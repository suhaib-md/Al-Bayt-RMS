import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { consumeApprovalInTransaction, readSession, validateCsrf, type AuthContext } from './auth.js';
import { creditLine } from './calculation.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { AppError } from './errors.js';
import { billDestination, financialYear, highestSequence, identityOf, invoiceSummary, settingsAt } from './invoicing.js';
import { claimedRefundPaise, invoiceRefunds, linkLedgerInTransaction, position, refundRecord, type Position } from './ledger.js';
import { allocatedQuantities, orderDependencies, orderRecord } from './orders.js';
import { activeDay, drawerMode, mayVerify, orderCompletion, paymentRecord } from './payments.js';
import { createPrintJobInTransaction, printerRoute, printEvent, renderCreditDocument } from './printing.js';
import { allocateLargestRemainder } from '../shared/money.js';
import { creditIssueSchema, creditPreviewSchema, refundApproveSchema, refundBinding, refundCompleteSchema, refundNoteSchema, refundRequestSchema, refundStartSchema, withdrawBinding, type CorrectionResult, type CreditableLine, type CreditDocument, type CreditGroup, type CreditLine, type CreditPreview, type CreditRecord, type CreditRequest, type CreditTotals, type InvoiceCorrections, type RefundRecord, type RefundState } from '../shared/correction-contracts.js';
import type { ApprovalBinding } from '../shared/auth-contracts.js';
import type { BillDocument, CalculatedLine, TaxSummaryRow } from '../shared/billing-contracts.js';
import type { UpiChannel } from '../shared/payment-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

const time = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const parsed = schema.safeParse(raw); if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Check the correction details.', false, undefined, Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'request', issue.message]))); return parsed.data; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  if (!actor.capabilities.includes('billing.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have access to credits and refunds.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before recording credits or refunds.');
  return actor;
}

type Remaining = { line: CalculatedLine; quantity: number; groups: CreditGroup[] };
const groupPaise = (groups: CreditGroup[]) => groups.reduce((sum, group) => sum + group.taxablePaise + group.components.reduce((n, c) => n + c.taxPaise, 0), 0);
function creditDocuments(db: DatabaseSync, invoiceId: string) { return db.prepare('SELECT c.*,d.payload_json document_json,b.trading_date,s.display_name issued_by,a.display_name approved_by FROM credit_notes c JOIN kitchen_documents d ON d.id=c.document_id JOIN business_days b ON b.id=c.day_id JOIN staff s ON s.id=c.actor_id JOIN staff a ON a.id=c.approver_id WHERE c.invoice_id=? ORDER BY c.ordinal').all(invoiceId).map(row => ({ row, document: JSON.parse(String(row.document_json)) as CreditDocument })); }
/** The issued snapshot, and what earlier credit notes left of each of its lines. */
function invoiceState(db: DatabaseSync, invoiceId: string) {
  const row = db.prepare('SELECT i.*,d.payload_json document_json FROM invoices i JOIN kitchen_documents d ON d.id=i.document_id WHERE i.id=?').get(invoiceId);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.');
  const document = JSON.parse(String(row.document_json)) as BillDocument, credits = creditDocuments(db, invoiceId), credited = credits.flatMap(credit => credit.document.lines);
  const remaining = document.lines.map((line): Remaining => {
    const earlier = credited.filter(credit => credit.lineId === line.id);
    return { line, quantity: line.quantity - earlier.reduce((sum, credit) => sum + credit.quantity, 0), groups: line.groups.map((group, g) => ({
      profileId: group.profileId, profileLabel: group.profileLabel, taxablePaise: earlier.reduce((left, credit) => left - credit.groups[g].taxablePaise, group.taxablePaise),
      components: group.components.map((c, i) => ({ label: c.label, rateBps: c.rateBps, taxPaise: earlier.reduce((left, credit) => left - credit.groups[g].components[i].taxPaise, c.taxPaise) })),
    })) };
  });
  return { document, issuedAt: String(row.issued_at), credits, remaining };
}

/** Whether a credit note may be issued now, and the plain reason when not. */
function creditReadiness(db: DatabaseSync, settings: RestaurantSettings | null, p: Position, remaining: Remaining[]) {
  if (!settings?.invoicing?.creditPrefix) return { code: 'CREDIT_UNCONFIGURED', reason: 'Set up the credit-note series in Settings > Tax before issuing credit notes.' };
  if (!settings.identity.name || !settings.identity.address) return { code: 'IDENTITY_UNCONFIGURED', reason: 'Add the restaurant name and address in Settings > Restaurant before issuing credit notes.' };
  if (!activeDay(db)) return { code: 'DAY_REQUIRED', reason: 'Open the business day before issuing credit notes.' };
  if (p.pendingPaise) return { code: 'PAYMENT_PENDING', reason: 'A UPI payment on this invoice is waiting to be verified. Confirm it or mark it not received first.' };
  if (remaining.every(line => !line.quantity)) return { code: 'CREDIT_LIMIT', reason: 'Everything on this invoice is already credited.' };
  return { code: null, reason: null };
}
const limit = (message: string, field: string) => new AppError('CREDIT_LIMIT', 422, message, false, undefined, { [field]: message });
/** Works out one credit from the issued snapshot. Nothing is stored. Taking the last unit of a line takes everything left on it, so credits always add up to the invoice. */
function creditState(db: DatabaseSync, request: CreditRequest, settings: RestaurantSettings | null) {
  const p = position(db, request.invoiceId), state = invoiceState(db, request.invoiceId), readiness = creditReadiness(db, settings, p, state.remaining);
  if (readiness.code) throw new AppError(readiness.code, 409, readiness.reason);
  if (p.ledgerVersion !== request.expectedLedgerVersion) throw new AppError('VERSION_CONFLICT', 409, 'Payments, credits or refunds on this invoice changed. Reload and review it.');
  const find = (lineId: string, index: number) => { const left = state.remaining.find(r => r.line.id === lineId); if (!left) throw limit('Choose a line from this invoice.', `selection.lines.${index}.lineId`); return left; };
  const selected = request.selection.kind === 'items'
    ? request.selection.lines.map(({ lineId, quantity }, index): { left: Remaining; quantity: number; groups: CreditGroup[] } => {
      const left = find(lineId, index);
      if (quantity > left.quantity) throw limit(`Only ${left.quantity} of ${left.line.name} can still be credited.`, `selection.lines.${index}.quantity`);
      const financial = { ...state.document.financial, priceBasis: 'exclusive' as const }, line: CalculatedLine = { ...left.line, quantity: left.quantity, groups: left.groups.map(group => ({ ...group, grossPaise: group.taxablePaise, discountPaise: 0 })) };
      return { left, quantity, groups: creditLine({ rules: '', token: '', origin: 'test', discount: null, taxSummary: [], totals: state.document.totals, financial, lines: [line] }, lineId, 0, quantity).groups };
    })
    : request.selection.lines.map(({ lineId, amountPaise }, index) => {
      const left = find(lineId, index), available = groupPaise(left.groups);
      if (amountPaise > available) throw limit(`${left.line.name} has less than this left to credit.`, `selection.lines.${index}.amountPaise`);
      const shares = allocateLargestRemainder(BigInt(amountPaise), left.groups.flatMap(group => [group.taxablePaise, ...group.components.map(c => c.taxPaise)]).map(BigInt)).map(Number); let next = 0;
      return { left, quantity: 0, groups: left.groups.map(group => ({ ...group, taxablePaise: shares[next++], components: group.components.map(c => ({ ...c, taxPaise: shares[next++] })) })) };
    });
  const lines = selected.map(({ left, quantity, groups }): CreditLine => { const taxablePaise = groups.reduce((sum, group) => sum + group.taxablePaise, 0), totalPaise = groupPaise(groups); return { lineId: left.line.id, name: left.line.name, quantity, groups, taxablePaise, taxPaise: totalPaise - taxablePaise, totalPaise }; });
  const summary = new Map<string, TaxSummaryRow>();
  for (const group of lines.flatMap(line => line.groups)) for (const c of group.components) { const key = `${group.profileId}|${c.label}|${c.rateBps}`, row = summary.get(key) ?? { profileId: group.profileId, profileLabel: group.profileLabel, componentLabel: c.label, rateBps: c.rateBps, taxablePaise: 0, taxPaise: 0 }; row.taxablePaise += group.taxablePaise; row.taxPaise += c.taxPaise; summary.set(key, row); }
  const taxablePaise = lines.reduce((sum, line) => sum + line.taxablePaise, 0), taxPaise = lines.reduce((sum, line) => sum + line.taxPaise, 0), unroundedPaise = taxablePaise + taxPaise;
  // The credit that uses up the last value also returns the bill's final rounding; no credit exceeds what is still charged.
  const exhausted = state.remaining.reduce((sum, left) => sum + groupPaise(left.groups), 0) === unroundedPaise, totalPaise = exhausted ? p.netInvoicePaise : Math.min(unroundedPaise, p.netInvoicePaise);
  if (!totalPaise && request.next === 'final') throw limit('There is nothing left to credit on this selection.', 'selection');
  const totals: CreditTotals = { taxablePaise, taxPaise, unroundedPaise, roundingPaise: totalPaise - unroundedPaise, totalPaise };
  if (request.next === 'release' && lines.some(line => line.lineId.startsWith('charge:'))) {
    const order = orderRecord(db, p.orderId), allocated = allocatedQuantities(db, p.orderId);
    for (const line of lines) allocated.set(line.lineId, (allocated.get(line.lineId) ?? 0) - line.quantity);
    if (order.lines.every(line => line.quantity <= (allocated.get(line.id) ?? 0))) throw new AppError('CHARGE_NEEDS_ITEMS', 409, 'A charge cannot be billed without items. Return it to the order together with items, or credit it for good.');
  }
  const netInvoicePaise = p.netInvoicePaise - totalPaise, after = { netInvoicePaise, balancePaise: Math.max(0, netInvoicePaise - p.netReceivedPaise), refundDuePaise: Math.max(0, p.netReceivedPaise - netInvoicePaise) };
  const token = createHash('sha256').update(JSON.stringify({ request, lines, totals, financial: state.document.financial })).digest('hex');
  const binding: ApprovalBinding = { action: 'billing.credit', entityId: `${p.invoiceId}:${token}`, entityVersion: p.ledgerVersion + 1, amountPaise: totalPaise, reason: request.reason };
  return { p, state, preview: { token, binding, lines, taxSummary: [...summary.values()], totals, next: request.next, after, previewOnly: true } satisfies CreditPreview };
}

/** Read-only calculation of a credit note. Nothing is stored and no number is used. */
export function previewCredit(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext): CreditPreview {
  access(db, config, token, ctx, false, csrf); return creditState(db, parse(creditPreviewSchema, raw), settingsAt(db, time(ctx)).value).preview;
}

export function readInvoiceCorrections(db: DatabaseSync, config: Config, token: string, invoiceId: string, ctx: AuthContext): InvoiceCorrections {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), invoiceId);
  const p = position(db, invoiceId), state = invoiceState(db, invoiceId), settings = settingsAt(db, time(ctx)).value, readiness = creditReadiness(db, settings, p, state.remaining), columns = printerRoute(settings, 'counter').columns;
  return {
    invoice: invoiceSummary(db, invoiceId), ledgerVersion: p.ledgerVersion, netInvoicePaise: p.netInvoicePaise, netReceivedPaise: p.netReceivedPaise, balancePaise: p.balancePaise, refundDuePaise: p.refundDuePaise, openRefundPaise: p.openRefundPaise,
    lines: state.remaining.map((left): CreditableLine => ({ lineId: left.line.id, name: left.line.name, quantity: left.line.quantity, remainingQuantity: left.quantity, remainingPaise: groupPaise(left.groups) })),
    credits: state.credits.map(({ row, document }): CreditRecord => ({ id: String(row.id), number: String(row.number), issuedAt: String(row.issued_at), tradingDate: String(row.trading_date), issuedBy: String(row.issued_by), approvedBy: String(row.approved_by), reason: String(row.reason), next: document.next, totalPaise: Number(row.total_paise), lines: document.lines, text: renderCreditDocument(document, columns, false) })),
    refunds: invoiceRefunds(db, invoiceId),
    payments: db.prepare('SELECT id FROM payments WHERE invoice_id=? ORDER BY ordinal').all(invoiceId).map(row => paymentRecord(db, String(row.id))).filter(payment => payment.state === 'confirmed').map(payment => ({ id: payment.id, method: payment.method, amountPaise: payment.amountPaise, reference: payment.reference, confirmedAt: payment.confirmedAt!, refundablePaise: payment.amountPaise - payment.refundPaise })),
    credit: { available: !readiness.code, reason: readiness.reason }, completion: orderCompletion(db, p.orderId), canVerifyUpi: mayVerify(actor, settings), dayOpen: !!activeDay(db), drawer: drawerMode(settings),
  };
}

const schemas = { credit: creditIssueSchema, 'request-refund': refundRequestSchema, 'approve-refund': refundApproveSchema, 'start-refund': refundStartSchema, 'complete-refund': refundCompleteSchema, 'fail-refund': refundNoteSchema, 'withdraw-refund': refundNoteSchema } as const;
type Operation = keyof typeof schemas;
export function correctionOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, name: string, raw: unknown, ctx: AuthContext): CorrectionResult {
  const actor = access(db, config, token, ctx, true, csrf), at = time(ctx);
  if (!Object.hasOwn(schemas, name)) throw new AppError('NOT_FOUND', 404, 'Correction operation not found.');
  const operation = name as Operation, schema = schemas[operation] as unknown as z.ZodType<unknown>;
  const envelope = parse(z.object({ payload: z.unknown(), approvalToken: z.string().max(128).nullable() }).strict(), raw), checked = parse(schema, envelope.payload);
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => at, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  return executeCommand(db, command, 'correction.' + operation, schema, checked, (payload): CorrectionResult => {
    const current = settingsAt(db, at), settings = current.value, openDay = activeDay(db);
    const day = () => { if (!openDay) throw new AppError('DAY_REQUIRED', 409, 'Open the business day before recording credits or refunds.'); return openDay; };
    const approve = (binding: ApprovalBinding, what: string) => {
      if (!envelope.approvalToken) throw new AppError('APPROVAL_REQUIRED', 403, `Fresh owner approval is required to ${what}.`);
      const grant = consumeApprovalInTransaction(db, envelope.approvalToken, actor.staff.id, binding, ctx);
      return { approverId: grant.approverId, approval: { approvalId: grant.approvalId, action: binding.action, entityVersion: binding.entityVersion, amountPaise: binding.amountPaise ?? null } };
    };
    const room = (orderId: string) => { const work = orderDependencies(db, orderId).work; if (work.adjustments.length >= 200 || work.refunds.length >= 200) throw new AppError('CORRECTION_LIMIT', 422, 'This order already has 200 credits or refunds, the most it can hold.'); };

    if (operation === 'credit') {
      const { previewToken, print, confirmed: _confirmed, ...request } = payload as z.infer<typeof creditIssueSchema>, { p, state, preview } = creditState(db, request, settings);
      if (preview.token !== previewToken) throw new AppError('PREVIEW_CONFLICT', 409, 'The credit changed since it was reviewed. Review it again before continuing.');
      room(p.orderId); const approval = approve(preview.binding, 'issue a credit note'), approver = db.prepare('SELECT login_id FROM staff WHERE id=?').get(approval.approverId)!;
      const invoicing = settings!.invoicing!, series = invoicing.creditPrefix!, year = financialYear(at, invoicing.yearStartMonth), sequence = highestSequence(db, series, year) + 1;
      if (sequence > 999_999) throw new AppError('CREDIT_NUMBER_LIMIT', 422, 'This credit-note series has reached 999999 for the year. Start a new series in Settings > Tax.');
      const id = randomUUID(), number = `${series}/${year}/${String(sequence).padStart(6, '0')}`, original = state.document, order = orderRecord(db, p.orderId), route = printerRoute(settings, 'counter');
      const document: CreditDocument = { id: randomUUID(), kind: 'credit-note', reference: number, dayId: day(), orderId: order.id, orderReference: order.reference, destination: billDestination(db, order), at, actor: actor.staff.loginId, approver: String(approver.login_id), creditId: id, identity: identityOf(settings), particulars: original.particulars, origin: original.origin, environment: config.environment, financial: original.financial, invoice: { id: p.invoiceId, number: p.number, issuedAt: state.issuedAt }, lines: preview.lines, taxSummary: preview.taxSummary, totals: preview.totals, reason: request.reason, next: request.next, credit: { number, series, financialYear: year, sequence, settingsVersion: current.version, token: preview.token, rules: original.invoice!.rules } };
      renderCreditDocument(document, route.columns, false); // every credit note must be printable
      db.prepare('INSERT INTO kitchen_documents(id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,NULL,?,NULL,?,?,?,?)').run(document.id, document.kind, document.dayId, document.orderId, number, at, actor.staff.id, JSON.stringify(document)); printEvent(db, at);
      db.prepare('INSERT INTO credit_notes(id,number,series,financial_year,sequence,invoice_id,order_id,day_id,document_id,issued_at,actor_id,approver_id,total_paise,reason,payload_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, number, series, year, sequence, p.invoiceId, p.orderId, document.dayId, document.id, at, actor.staff.id, approval.approverId, preview.totals.totalPaise, request.reason, JSON.stringify({ next: request.next, previewToken: preview.token, settingsVersion: current.version }));
      for (const line of preview.lines) db.prepare('INSERT INTO credit_lines(credit_id,invoice_id,order_id,line_ref,quantity,next,total_paise) VALUES (?,?,?,?,?,?,?)').run(id, p.invoiceId, p.orderId, line.lineId, line.quantity, request.next, line.totalPaise);
      linkLedgerInTransaction(db, config, p.orderId, command, 'credit-issued', `Credit note ${number} issued against ${p.number}.`, true);
      const printJobId = print ? createPrintJobInTransaction(db, document, route, actor.staff.id, at, 'Credit note.') : null;
      appendAudit(db, command, { action: 'billing.credit', entityId: id, reason: request.reason, ...approval });
      const after = position(db, p.invoiceId); return { kind: 'credit', creditId: id, number, invoiceId: p.invoiceId, totalPaise: preview.totals.totalPaise, balancePaise: after.balancePaise, refundDuePaise: after.refundDuePaise, printJobId };
    }

    const event = (id: string, version: number, state: RefundState, detail: { note?: string | null; channel?: UpiChannel | null; approverId?: string } = {}, reference: string | null = null) => { db.prepare('INSERT INTO refund_events(refund_id,version,state,day_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,?,?)').run(id, version, state, day(), reference, at, actor.staff.id, JSON.stringify(detail)); };
    const finish = (id: string, drawer: 'none' | 'simulated' = 'none'): CorrectionResult => { const done = refundRecord(db, id), p = position(db, done.invoiceId); return { kind: 'refund', refundId: id, invoiceId: done.invoiceId, state: done.state, amountPaise: done.amountPaise, balancePaise: p.balancePaise, refundDuePaise: p.refundDuePaise, drawer }; };
    if (operation === 'request-refund') {
      const r = payload as z.infer<typeof refundRequestSchema>, payment = paymentRecord(db, r.paymentId), p = position(db, payment.invoiceId), method = r.destination === 'cash-in-hand' ? 'cash' : 'upi'; day();
      if (p.ledgerVersion !== r.expectedLedgerVersion) throw new AppError('VERSION_CONFLICT', 409, 'Payments, credits or refunds on this invoice changed. Reload and review it.');
      if (payment.state !== 'confirmed') throw new AppError('PAYMENT_NOT_CONFIRMED', 409, 'Only money that was received can be refunded.');
      if (r.destination === 'original-upi' && payment.method !== 'upi') throw new AppError('INVALID_DESTINATION', 422, 'This payment was made in cash, so there is no original UPI account.', false, undefined, { destination: 'Choose cash or another UPI account.' });
      if (r.amountPaise > payment.amountPaise - claimedRefundPaise(db, payment.id)) throw new AppError('REFUND_LIMIT', 409, 'This is more than can still be refunded from this payment.', false, undefined, { amountPaise: 'Enter no more than the amount left to refund.' });
      if (r.amountPaise > Math.max(0, p.refundDuePaise - p.openRefundPaise) && !r.reopensBalance) throw new AppError('REFUND_REOPENS_BALANCE', 409, 'The invoice still charges this money, so it would be unpaid again after the refund. Issue a credit note first, or confirm that this is intended.', false, undefined, { reopensBalance: 'Confirm that the invoice will have an amount due again.' });
      room(p.orderId); const id = randomUUID();
      db.prepare('INSERT INTO refunds(id,payment_id,invoice_id,order_id,day_id,method,destination,amount_paise,reason,created_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id, payment.id, p.invoiceId, p.orderId, day(), method, r.destination, r.amountPaise, r.reason, at, actor.staff.id);
      event(id, 1, 'requested', { note: r.reason });
      linkLedgerInTransaction(db, config, p.orderId, command, 'refund-requested', `Refund on ${p.number} requested. Nothing is returned yet.`); appendAudit(db, command, { action: 'refund.request', entityId: id, reason: r.reason }); return finish(id);
    }

    const { refundId, expectedVersion } = payload as { refundId: string; expectedVersion: number }, refund = refundRecord(db, refundId); day();
    if (refund.state === 'completed') throw new AppError('ALREADY_COMPLETED', 409, 'This refund is already completed. Nothing more was recorded.');
    const wanted: Record<Exclude<Operation, 'credit' | 'request-refund'>, RefundState[]> = { 'approve-refund': ['requested'], 'start-refund': refund.method === 'upi' ? ['approved', 'failed'] : [], 'complete-refund': refund.method === 'upi' ? ['executing'] : ['approved', 'failed'], 'fail-refund': refund.method === 'upi' ? ['executing'] : ['approved', 'failed'], 'withdraw-refund': ['requested', 'approved', 'failed'] };
    if (!wanted[operation].includes(refund.state)) throw new AppError('REFUND_STATE', 409, stateMessage(refund, operation));
    if (refund.version !== expectedVersion) throw new AppError('VERSION_CONFLICT', 409, 'This refund changed. Reload and review it.');
    const advance = (state: RefundState, detail: Parameters<typeof event>[3], label: string, audit: Omit<Parameters<typeof appendAudit>[2], 'entityId'>, reference: string | null = null) => { event(refund.id, refund.version + 1, state, detail, reference); linkLedgerInTransaction(db, config, refund.orderId, command, 'refund-' + state, `Refund on ${refund.invoiceNumber} ${label}`); appendAudit(db, command, { ...audit, entityId: refund.id }); };

    if (operation === 'approve-refund') { const approval = approve(refundBinding(refund), 'approve this refund'); advance('approved', { approverId: approval.approverId }, 'approved. Nothing is returned yet.', { action: 'refund.approve', reason: refund.reason, ...approval }); return finish(refund.id); }
    if (operation === 'start-refund') { advance('executing', {}, 'sent by UPI and not confirmed yet.', { action: 'refund.start', reason: `UPI refund on ${refund.invoiceNumber} started.` }); return finish(refund.id); }
    if (operation === 'fail-refund') { const { reason } = payload as z.infer<typeof refundNoteSchema>; advance('failed', { note: reason }, 'did not go through and is still owed.', { action: 'refund.fail', reason }); return finish(refund.id); }
    if (operation === 'withdraw-refund') {
      const { reason } = payload as z.infer<typeof refundNoteSchema>, approval = refund.state === 'requested' ? null : approve(withdrawBinding(refund, reason), 'withdraw an approved refund');
      advance('withdrawn', { note: reason, ...(approval ? { approverId: approval.approverId } : {}) }, 'withdrawn. Nothing was returned.', { action: 'refund.withdraw', reason, ...approval }); return finish(refund.id);
    }
    const c = payload as z.infer<typeof refundCompleteSchema>, drawer = drawerMode(settings);
    if (refund.method === 'cash') {
      if (c.channel || c.reference) throw new AppError('INVALID_REQUEST', 422, 'A cash refund has no transfer reference.');
      advance('completed', { note: c.note }, 'paid out in cash.', { action: 'refund.complete', reason: `Cash refund on ${refund.invoiceNumber} handed over.` });
      if (drawer !== 'none') db.prepare('INSERT INTO drawer_events(id,payment_id,day_id,outcome,reason,created_at,actor_id) VALUES (?,NULL,?,?,?,?,?)').run(randomUUID(), day(), 'simulated', `Cash refund on ${refund.invoiceNumber}.`, at, actor.staff.id);
      return finish(refund.id, drawer);
    }
    if (!mayVerify(actor, settings)) throw new AppError('FORBIDDEN', 403, 'Only the owner can confirm UPI refunds under the current policy.');
    if (!c.channel || !c.reference) throw new AppError('EVIDENCE_REQUIRED', 422, 'Say where you saw the refund and enter its reference.', false, undefined, { ...(c.channel ? {} : { channel: 'Choose where you checked.' }), ...(c.reference ? {} : { reference: 'Enter the refund reference shown there.' }) });
    if (db.prepare("SELECT 1 FROM payments WHERE reference=? UNION SELECT 1 FROM payment_events WHERE reference=? UNION SELECT 1 FROM refund_events WHERE reference=? AND state='completed'").get(c.reference, c.reference, c.reference)) throw new AppError('REFERENCE_USED', 409, 'This reference already belongs to another payment or refund. Enter the reference of this refund.', false, undefined, { reference: 'Already used.' });
    advance('completed', { note: c.note, channel: c.channel }, 'confirmed as returned by UPI.', { action: 'refund.complete', reason: `UPI refund on ${refund.invoiceNumber} confirmed through ${c.channel}.` }, c.reference); return finish(refund.id);
  });
}
function stateMessage(refund: RefundRecord, operation: Operation) {
  if (refund.state === 'withdrawn') return 'This refund was withdrawn. Ask for a new one if money must be returned.';
  if (refund.state === 'requested') return 'The owner has not approved this refund yet.';
  if (operation === 'approve-refund') return 'This refund was already approved.';
  if (refund.state === 'executing') return 'This UPI refund was started. Confirm that it arrived, or record that it failed.';
  return refund.method === 'cash' ? 'A cash refund is handed over, not sent.' : 'Start the UPI refund first, then confirm it once it shows as sent.';
}

const resultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('credit'), creditId: z.string().uuid(), number: z.string(), invoiceId: z.string().uuid(), totalPaise: z.number().int(), balancePaise: z.number().int(), refundDuePaise: z.number().int(), printJobId: z.string().uuid().nullable() }).strict(),
  z.object({ kind: z.literal('refund'), refundId: z.string().uuid(), invoiceId: z.string().uuid(), state: z.enum(['requested', 'approved', 'executing', 'failed', 'completed', 'withdrawn']), amountPaise: z.number().int(), balancePaise: z.number().int(), refundDuePaise: z.number().int(), drawer: z.enum(['none', 'simulated']) }).strict(),
]);
/** After a lost response: the committed result of this account's request, or null if it never committed. */
export function correctionOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): CorrectionResult | null {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), key);
  const row = db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id, key), result = row ? resultSchema.safeParse(JSON.parse(String(row.result_json))) : null;
  return result?.success ? result.data : null;
}
