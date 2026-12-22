import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { consumeApprovalInTransaction, readSession, validateCsrf, type AuthContext } from './auth.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { AppError } from './errors.js';
import { invoiceSummary, orderInvoices } from './invoicing.js';
import { invoicedChargeIds, orderDependencies, orderRecord, recordOrderDependenciesInTransaction } from './orders.js';
import { cashSchema, confirmSchema, differenceSchema, drawerBinding, drawerSchema, exceptionNoteSchema, rejectSchema, reuseBinding, reversalBinding, reverseSchema, upiSchema, type DayTotals, type InvoicePayments, type OrderCompletion, type PaymentEvent, type PaymentException, type PaymentRecord, type PaymentResult, type PaymentReview, type PaymentState, type ReferenceUse, type UpiChannel } from '../shared/payment-contracts.js';
import type { ApprovalBinding, SessionView } from '../shared/auth-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

const time = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
const current = (db: DatabaseSync, at: string) => { const row = db.prepare('SELECT payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at); return row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null; };
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const parsed = schema.safeParse(raw); if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Check the payment details.', false, undefined, Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'request', issue.message]))); return parsed.data; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  if (!actor.capabilities.includes('billing.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have payment access.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before recording payments.');
  return actor;
}
const activeDay = (db: DatabaseSync) => { const row = db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get(); return row ? String(row.day_id) : null; };
/** Development proposal pending Q11/Q34: only the owner verifies UPI until the owner allows operators to. */
const mayVerify = (actor: SessionView, settings: RestaurantSettings | null) => actor.staff.role === 'owner' || settings?.limits.upiVerifier === 'operator';
/** Only the labelled TEST simulation exists; no drawer hardware is selected (DEC-02). */
const drawerMode = (settings: RestaurantSettings | null): 'none' | 'simulated' => settings?.printing.mode === 'simulated' && settings.printing.cashDrawer === 'simulated' ? 'simulated' : 'none';

const latest = '(SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1)';
const effectiveReference = '(SELECT COALESCE(p.reference,(SELECT e.reference FROM payment_events e WHERE e.payment_id=p.id AND e.reference IS NOT NULL ORDER BY e.version LIMIT 1)))';
/** Other payments that recorded the same reference. The entries this one corrects are the same transfer, not a reuse. */
function referenceUses(db: DatabaseSync, reference: string | null, paymentId: string, replacesId: string | null): ReferenceUse[] {
  if (!reference) return [];
  const rows = db.prepare(`WITH RECURSIVE corrected(id) AS (SELECT ? UNION SELECT p.replaces_id FROM payments p JOIN corrected c ON p.id=c.id WHERE p.replaces_id IS NOT NULL), replacing(id) AS (SELECT ? UNION SELECT p.id FROM payments p JOIN replacing r ON p.replaces_id=r.id)
    SELECT p.id,p.amount_paise,i.number,${latest} state FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.id IN (SELECT id FROM payments WHERE reference=? UNION SELECT payment_id FROM payment_events WHERE reference=?) AND p.id<>? AND p.id NOT IN (SELECT id FROM corrected WHERE id IS NOT NULL) AND p.id NOT IN (SELECT id FROM replacing) ORDER BY p.ordinal LIMIT 20`).all(replacesId, paymentId, reference, reference, paymentId);
  return rows.map(row => ({ paymentId: String(row.id), invoiceNumber: String(row.number), amountPaise: Number(row.amount_paise), state: row.state as PaymentState }));
}
const paymentSql = `SELECT p.*,${effectiveReference} effective_reference,i.number invoice_number,o.reference order_reference,s.display_name recorded_by,(SELECT n.id FROM payments n WHERE n.replaces_id=p.id) replaced_by FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN orders o ON o.id=p.order_id JOIN staff s ON s.id=p.actor_id`;
function toPayment(db: DatabaseSync, row: Record<string, unknown>): PaymentRecord {
  const id = String(row.id), history = db.prepare('SELECT e.*,s.display_name,a.display_name approver FROM payment_events e JOIN staff s ON s.id=e.actor_id LEFT JOIN staff a ON a.id=json_extract(e.payload_json,\'$.approverId\') WHERE e.payment_id=? ORDER BY e.version').all(id).map((event): PaymentEvent => {
    const detail = JSON.parse(String(event.payload_json)) as { note?: string | null; channel?: UpiChannel | null };
    return { version: Number(event.version), state: event.state as PaymentState, at: String(event.created_at), by: String(event.display_name), note: detail.note ?? null, channel: detail.channel ?? null, reference: event.reference ? String(event.reference) : null, approver: event.approver ? String(event.approver) : null };
  });
  const confirmed = history.find(event => event.state === 'confirmed') ?? null, last = history.at(-1)!, reference = row.effective_reference ? String(row.effective_reference) : null, replacesId = row.replaces_id ? String(row.replaces_id) : null;
  return {
    id, invoiceId: String(row.invoice_id), invoiceNumber: String(row.invoice_number), orderId: String(row.order_id), orderReference: String(row.order_reference), method: row.method as PaymentRecord['method'], amountPaise: Number(row.amount_paise),
    tenderedPaise: row.tendered_paise === null ? null : Number(row.tendered_paise), changePaise: row.change_paise === null ? null : Number(row.change_paise), reference, state: last.state, version: last.version,
    recordedAt: String(row.created_at), recordedBy: String(row.recorded_by), confirmedAt: confirmed?.at ?? null, confirmedBy: confirmed?.by ?? null, channel: confirmed?.channel ?? null, replacesId, replacedById: row.replaced_by ? String(row.replaced_by) : null, referenceUses: referenceUses(db, reference, id, replacesId), history,
  };
}
function payment(db: DatabaseSync, id: string) { const row = db.prepare(`${paymentSql} WHERE p.id=?`).get(id); if (!row) throw new AppError('NOT_FOUND', 404, 'Payment not found.'); return toPayment(db, row); }

/** Balance from eligible postings: the issued amount less confirmed payments that were not reversed. */
function position(db: DatabaseSync, invoiceId: string) {
  const row = db.prepare(`SELECT i.order_id,i.number,i.payable_paise,(SELECT COUNT(*) FROM payment_events e JOIN payments p ON p.id=e.payment_id WHERE p.invoice_id=i.id) version,
    (SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.invoice_id=i.id AND ${latest}='confirmed') confirmed,(SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.invoice_id=i.id AND ${latest}='pending') pending FROM invoices i WHERE i.id=?`).get(invoiceId);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.');
  const confirmedPaise = Number(row.confirmed), pendingPaise = Number(row.pending), balancePaise = Number(row.payable_paise) - confirmedPaise;
  return { invoiceId, orderId: String(row.order_id), number: String(row.number), paymentVersion: Number(row.version), confirmedPaise, pendingPaise, balancePaise, availablePaise: balancePaise - pendingPaise };
}

const exceptionSql = 'SELECT x.*,s.display_name opened_by,i.number invoice_number,p.amount_paise FROM payment_exceptions x JOIN staff s ON s.id=x.actor_id LEFT JOIN payments p ON p.id=x.payment_id LEFT JOIN invoices i ON i.id=p.invoice_id';
const exceptionState = '(SELECT v.state FROM payment_exception_events v WHERE v.exception_id=x.id ORDER BY v.version DESC LIMIT 1)';
function toException(db: DatabaseSync, row: Record<string, unknown>): PaymentException {
  const detail = JSON.parse(String(row.payload_json)) as Pick<PaymentException, 'difference' | 'statementPaise' | 'reference'>;
  const history = db.prepare('SELECT v.*,s.display_name FROM payment_exception_events v JOIN staff s ON s.id=v.actor_id WHERE v.exception_id=? ORDER BY v.version').all(String(row.id)).map(event => ({ version: Number(event.version), state: event.state as PaymentException['state'], at: String(event.created_at), by: String(event.display_name), note: String(event.note) }));
  return { id: String(row.id), kind: row.kind as PaymentException['kind'], difference: detail.difference, paymentId: row.payment_id ? String(row.payment_id) : null, invoiceNumber: row.invoice_number ? String(row.invoice_number) : null, recordedPaise: row.amount_paise === null ? null : Number(row.amount_paise), statementPaise: detail.statementPaise, reference: detail.reference, state: history.at(-1)!.state, version: history.at(-1)!.version, openedAt: String(row.created_at), openedBy: String(row.opened_by), history };
}

/** ORD-10 readiness from actual records. Completing an order also needs the kitchen fulfilment tracking that arrives in P15. */
export function orderCompletion(db: DatabaseSync, orderId: string): OrderCompletion {
  const order = orderRecord(db, orderId), work = orderDependencies(db, orderId).work, invoiced = invoicedChargeIds(db, orderId), blockers: string[] = [];
  if (order.status === 'cancelled') return { ready: false, blockers: ['The order is cancelled.'] };
  if (order.lines.some(line => line.quantity > line.allocatedQuantity) || order.charges.some(charge => !invoiced.has(charge.id))) blockers.push('Some items or charges are not on an invoice yet.');
  if (work.invoices.some(invoice => invoice.balancePaise)) blockers.push('An invoice still has a balance to pay.');
  if (work.pendingPayments) blockers.push('A UPI payment is waiting to be verified.');
  if (db.prepare(`SELECT 1 FROM payment_exceptions x JOIN payments p ON p.id=x.payment_id WHERE p.order_id=? AND ${exceptionState}<>'resolved'`).get(orderId)) blockers.push('A payment exception is still open.');
  if (work.refundPaise) blockers.push('A refund is still owed.');
  if (work.unresolvedKitchen || order.lines.some(line => line.quantity > line.sentQuantity)) blockers.push('Kitchen work is not finished.');
  return { ready: !blockers.length, blockers };
}

export function readInvoicePayments(db: DatabaseSync, config: Config, token: string, invoiceId: string, ctx: AuthContext): InvoicePayments {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), invoiceId);
  const p = position(db, invoiceId), settings = current(db, time(ctx));
  return { invoice: invoiceSummary(db, invoiceId), paymentVersion: p.paymentVersion, confirmedPaise: p.confirmedPaise, pendingPaise: p.pendingPaise, balancePaise: p.balancePaise, availablePaise: p.availablePaise, payments: db.prepare(`${paymentSql} WHERE p.invoice_id=? ORDER BY p.ordinal`).all(invoiceId).map(row => toPayment(db, row)), siblings: orderInvoices(db, p.orderId).map(({ id, number, balancePaise, pendingPaise }) => ({ id, number, balancePaise, pendingPaise })), completion: orderCompletion(db, p.orderId), canVerifyUpi: mayVerify(actor, settings), dayOpen: !!activeDay(db), drawer: drawerMode(settings) };
}

/** Net takings by the day each posting happened, so a later correction counts in the day it was made. */
function dayTotals(db: DatabaseSync, dayId: string): DayTotals {
  const net = (method: string) => Number(db.prepare("SELECT COALESCE(SUM(CASE e.state WHEN 'confirmed' THEN p.amount_paise ELSE -p.amount_paise END),0) n FROM payment_events e JOIN payments p ON p.id=e.payment_id WHERE e.day_id=? AND p.method=? AND e.state IN ('confirmed','reversed')").get(dayId, method)!.n);
  return { tradingDate: String(db.prepare('SELECT trading_date FROM business_days WHERE id=?').get(dayId)!.trading_date), invoicedPaise: Number(db.prepare('SELECT COALESCE(SUM(payable_paise),0) n FROM invoices WHERE day_id=?').get(dayId)!.n), cashPaise: net('cash'), upiPaise: net('upi'), pendingPaise: Number(db.prepare(`SELECT COALESCE(SUM(p.amount_paise),0) n FROM payments p WHERE p.day_id=? AND ${latest}='pending'`).get(dayId)!.n) };
}
/** Everything still needing attention, oldest first, whichever day it came from, plus the latest resolved cases. */
export function paymentReview(db: DatabaseSync, config: Config, token: string, ctx: AuthContext): PaymentReview {
  const actor = access(db, config, token, ctx), settings = current(db, time(ctx)), dayId = activeDay(db);
  return {
    pending: db.prepare(`${paymentSql} WHERE ${latest}='pending' ORDER BY p.ordinal`).all().map(row => toPayment(db, row)),
    exceptions: db.prepare(`${exceptionSql} WHERE ${exceptionState}<>'resolved' ORDER BY x.ordinal`).all().map(row => toException(db, row)),
    resolved: db.prepare(`${exceptionSql} WHERE ${exceptionState}='resolved' ORDER BY (SELECT MAX(v.ordinal) FROM payment_exception_events v WHERE v.exception_id=x.id) DESC LIMIT 20`).all().map(row => toException(db, row)),
    totals: dayId && actor.capabilities.includes('reports.view') ? dayTotals(db, dayId) : null, canVerifyUpi: mayVerify(actor, settings), dayOpen: !!dayId, drawer: drawerMode(settings),
  };
}

const schemas = { cash: cashSchema, upi: upiSchema, confirm: confirmSchema, reject: rejectSchema, reverse: reverseSchema, 'report-difference': differenceSchema, investigate: exceptionNoteSchema, resolve: exceptionNoteSchema, 'open-drawer': drawerSchema } as const;
type Operation = keyof typeof schemas;
export function paymentOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, name: string, raw: unknown, ctx: AuthContext): PaymentResult {
  const actor = access(db, config, token, ctx, true, csrf), at = time(ctx);
  if (!Object.hasOwn(schemas, name)) throw new AppError('NOT_FOUND', 404, 'Payment operation not found.');
  const operation = name as Operation, schema = schemas[operation] as unknown as z.ZodType<unknown>;
  const envelope = parse(z.object({ payload: z.unknown(), approvalToken: z.string().max(128).nullable() }).strict(), raw), checked = parse(schema, envelope.payload);
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => at, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  return executeCommand(db, command, 'payment.' + operation, schema, checked, (payload): PaymentResult => {
    const settings = current(db, at), drawer = drawerMode(settings), openDay = activeDay(db);
    const day = () => { if (!openDay) throw new AppError('DAY_REQUIRED', 409, 'Open the business day before recording payments.'); return openDay; };
    const approve = (binding: ApprovalBinding, what: string) => {
      if (!envelope.approvalToken) throw new AppError('APPROVAL_REQUIRED', 403, `Fresh owner approval is required to ${what}.`);
      const grant = consumeApprovalInTransaction(db, envelope.approvalToken, actor.staff.id, binding, ctx);
      return { approverId: grant.approverId, approval: { approvalId: grant.approvalId, action: binding.action, entityVersion: binding.entityVersion, amountPaise: binding.amountPaise ?? null } };
    };
    const verifier = (what: string) => { if (!mayVerify(actor, settings)) throw new AppError('FORBIDDEN', 403, `Only the owner can ${what} under the current policy.`); };
    const event = (id: string, version: number, state: PaymentState, detail: { note?: string | null; channel?: UpiChannel; approverId?: string }, reference: string | null = null) => { db.prepare('INSERT INTO payment_events(payment_id,version,state,day_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,?,?)').run(id, version, state, day(), reference, at, actor.staff.id, JSON.stringify(detail)); };
    const exceptionEvent = (id: string, version: number, state: PaymentException['state'], note: string) => { db.prepare('INSERT INTO payment_exception_events(exception_id,version,state,note,created_at,actor_id) VALUES (?,?,?,?,?,?)').run(id, version, state, note, at, actor.staff.id); };
    const raise = (kind: PaymentException['kind'], paymentId: string | null, detail: Pick<PaymentException, 'difference' | 'statementPaise' | 'reference'>, note: string) => { const id = randomUUID(); db.prepare('INSERT INTO payment_exceptions(id,kind,payment_id,day_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,?)').run(id, kind, paymentId, openDay, at, actor.staff.id, JSON.stringify(detail)); exceptionEvent(id, 1, 'open', note); return id; };
    const closeReuse = (paymentId: string, note: string) => { for (const row of db.prepare(`${exceptionSql} WHERE x.payment_id=? AND x.kind='reused-reference' AND ${exceptionState}<>'resolved'`).all(paymentId)) exceptionEvent(String(row.id), toException(db, row).version + 1, 'resolved', note); };
    const openDrawer = (paymentId: string | null, reason: string) => { const id = randomUUID(); db.prepare('INSERT INTO drawer_events(id,payment_id,day_id,outcome,reason,created_at,actor_id) VALUES (?,?,?,?,?,?,?)').run(id, paymentId, day(), 'simulated', reason, at, actor.staff.id); return id; };
    const loadPayment = (id: string, expectedVersion: number, state: PaymentState) => {
      const record = payment(db, id);
      if (record.state !== state) throw state === 'pending' ? new AppError('PAYMENT_NOT_PENDING', 409, 'This payment is no longer waiting to be verified. Reload to see what happened.') : new AppError('PAYMENT_NOT_CONFIRMED', 409, 'Only a confirmed payment can be corrected this way.');
      if (record.version !== expectedVersion) throw new AppError('VERSION_CONFLICT', 409, 'This payment changed. Reload and review it.');
      return record;
    };
    /** Records one payment inside this transaction. Cash is received as it is recorded; UPI always starts unverified. */
    const record = (invoiceId: string, entry: { method: 'cash'; amountPaise: number; tenderedPaise: number } | { method: 'upi'; amountPaise: number; reference: string | null }, replacesId: string | null, note: string | null) => {
      const available = position(db, invoiceId), id = randomUUID(), cash = entry.method === 'cash';
      if (cash && entry.tenderedPaise < entry.amountPaise) throw new AppError('INSUFFICIENT_TENDER', 422, 'The cash received is less than the amount being paid. Lower the amount or collect the rest.', false, undefined, { tenderedPaise: 'Enter at least the amount being paid.' });
      if (entry.amountPaise > available.availablePaise) throw new AppError('EXCEEDS_BALANCE', 409, available.pendingPaise ? 'This is more than can be recorded now: part of the balance is waiting for UPI verification. Verify it or mark it not received first.' : 'This is more than the remaining balance of the invoice.', false, undefined, { amountPaise: 'Enter no more than the amount left to record.' });
      if (orderDependencies(db, available.orderId).work.payments.length >= 200) throw new AppError('PAYMENT_LIMIT', 422, 'This order already has 200 payment records, the most it can hold.');
      const change = cash ? entry.tenderedPaise - entry.amountPaise : null, reference = cash ? null : entry.reference;
      db.prepare('INSERT INTO payments(id,invoice_id,order_id,day_id,method,amount_paise,tendered_paise,change_paise,reference,replaces_id,created_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(id, invoiceId, available.orderId, day(), entry.method, entry.amountPaise, cash ? entry.tenderedPaise : null, change, reference, replacesId, at, actor.staff.id);
      event(id, 1, cash ? 'confirmed' : 'pending', { note });
      const uses = referenceUses(db, reference, id, replacesId);
      if (uses.length) raise('reused-reference', id, { difference: null, statementPaise: null, reference }, `The same reference is already on ${uses.map(use => use.invoiceNumber).join(', ')}.`.slice(0, 500));
      return { id, change };
    };
    /** Writes the resulting balances, pending count and payment links to the order (and its table) in this transaction. */
    const link = (invoiceId: string, action: string, reason: string) => {
      const p = position(db, invoiceId), deps = orderDependencies(db, p.orderId), order = orderRecord(db, p.orderId);
      const ids = db.prepare('SELECT id FROM payments WHERE order_id=? ORDER BY ordinal').all(p.orderId).map(row => String(row.id)), pending = Number(db.prepare(`SELECT COUNT(*) n FROM payments p WHERE p.order_id=? AND ${latest}='pending'`).get(p.orderId)!.n);
      recordOrderDependenciesInTransaction(db, config, p.orderId, order.version, deps.version, { ...deps.work, payments: ids, pendingPayments: pending, invoices: deps.work.invoices.map(invoice => ({ ...invoice, balancePaise: position(db, invoice.id).balancePaise })) }, command, { action, reason: reason.slice(0, 500) });
      return p;
    };
    const finish = (paymentId: string, extra: Partial<Extract<PaymentResult, { kind: 'payment' }>> = {}): PaymentResult => { const done = payment(db, paymentId), p = position(db, done.invoiceId); return { kind: 'payment', paymentId, invoiceId: done.invoiceId, state: done.state, amountPaise: done.amountPaise, changePaise: done.changePaise, balancePaise: p.balancePaise, paymentVersion: p.paymentVersion, drawer: 'none', replacementId: null, ...extra }; };

    if (operation === 'cash' || operation === 'upi') {
      const p = payload as z.infer<typeof cashSchema> | z.infer<typeof upiSchema>, before = position(db, p.invoiceId); day();
      if (before.paymentVersion !== p.expectedPaymentVersion) throw new AppError('VERSION_CONFLICT', 409, 'Payments on this invoice changed. Check the new balance before recording another.');
      const made = record(p.invoiceId, 'tenderedPaise' in p ? { method: 'cash', amountPaise: p.amountPaise, tenderedPaise: p.tenderedPaise } : { method: 'upi', amountPaise: p.amountPaise, reference: p.reference }, null, null), cash = operation === 'cash';
      link(p.invoiceId, cash ? 'payment-confirmed' : 'payment-pending', cash ? `Cash payment on ${before.number} received.` : `UPI payment on ${before.number} recorded; not verified yet.`);
      appendAudit(db, command, { action: 'payment.' + operation, entityId: made.id, reason: cash ? `Cash received on ${before.number}.` : `UPI recorded on ${before.number}, awaiting verification.` });
      if (cash && drawer !== 'none') openDrawer(made.id, `Cash received on ${before.number}.`);
      return finish(made.id, { drawer: cash ? drawer : 'none' });
    }
    if (operation === 'confirm') {
      const p = payload as z.infer<typeof confirmSchema>; verifier('verify UPI payments'); const entry = loadPayment(p.paymentId, p.expectedVersion, 'pending');
      if (entry.reference && p.reference && entry.reference !== p.reference) throw new AppError('REFERENCE_MISMATCH', 409, 'This is not the reference recorded for the payment. If the wrong one was recorded, mark this entry not received and record it again.', false, undefined, { reference: 'Does not match the recorded reference.' });
      const added = entry.reference ? null : p.reference, uses = entry.referenceUses.length ? entry.referenceUses : referenceUses(db, added, entry.id, entry.replacesId);
      if (uses.length && !p.reuseReview) throw new AppError('DUPLICATE_REFERENCE_REVIEW', 409, `This reference is already on ${uses.map(use => use.invoiceNumber).join(', ')}. Check that two separate payments arrived, then record the review.`, false, undefined, { reuseReview: 'Explain how you know this is a separate payment.' });
      const approval = uses.length ? approve(reuseBinding(entry, p.reuseReview!), 'accept a reused reference') : null;
      event(entry.id, entry.version + 1, 'confirmed', { note: approval ? p.reuseReview : p.note, channel: p.channel, ...(approval ? { approverId: approval.approverId } : {}) }, added);
      if (approval) { if (added) raise('reused-reference', entry.id, { difference: null, statementPaise: null, reference: added }, 'The reference typed at verification was already recorded.'); closeReuse(entry.id, p.reuseReview!); }
      link(entry.invoiceId, 'payment-confirmed', `UPI payment on ${entry.invoiceNumber} verified.`);
      appendAudit(db, command, { action: 'payment.confirm', entityId: entry.id, reason: p.reuseReview && approval ? p.reuseReview : `UPI on ${entry.invoiceNumber} verified through ${p.channel}.`, ...approval });
      return finish(entry.id);
    }
    if (operation === 'reject') {
      const p = payload as z.infer<typeof rejectSchema>, entry = loadPayment(p.paymentId, p.expectedVersion, 'pending');
      event(entry.id, entry.version + 1, 'rejected', { note: p.reason }); closeReuse(entry.id, p.reason);
      link(entry.invoiceId, 'payment-rejected', `UPI payment on ${entry.invoiceNumber} marked not received.`); appendAudit(db, command, { action: 'payment.reject', entityId: entry.id, reason: p.reason });
      return finish(entry.id);
    }
    if (operation === 'reverse') {
      const p = payload as z.infer<typeof reverseSchema>, entry = loadPayment(p.paymentId, p.expectedVersion, 'confirmed'), approval = approve(reversalBinding(entry, p.reason, p.replacement), 'correct a confirmed payment');
      event(entry.id, entry.version + 1, 'reversed', { note: p.reason, approverId: approval.approverId });
      const replacement = p.replacement ? record(entry.invoiceId, p.replacement, entry.id, `Replaces an entry made by mistake: ${p.reason}`.slice(0, 500)) : null;
      link(entry.invoiceId, 'payment-reversed', `Mistaken payment on ${entry.invoiceNumber} reversed${replacement ? ' and replaced' : ''}.`); appendAudit(db, command, { action: 'payment.reverse', entityId: entry.id, reason: p.reason, ...approval });
      return finish(entry.id, { replacementId: replacement?.id ?? null, changePaise: replacement?.change ?? null });
    }
    if (operation === 'report-difference') {
      const p = payload as z.infer<typeof differenceSchema>, entry = p.paymentId ? payment(db, p.paymentId) : null;
      if (entry && entry.method !== 'upi') throw new AppError('NOT_DIGITAL', 422, 'Cash does not appear on a merchant statement. Choose a UPI payment.');
      if (entry && p.difference === 'amount-differs' && p.statementPaise === entry.amountPaise) throw new AppError('NO_DIFFERENCE', 422, 'The statement amount is the same as the recorded amount.', false, undefined, { statementPaise: 'Same as the recorded amount.' });
      const id = raise('statement-difference', p.paymentId, { difference: p.difference, statementPaise: p.statementPaise, reference: p.reference ?? entry?.reference ?? null }, p.note);
      appendAudit(db, command, { action: 'payment.report-difference', entityId: id, reason: p.note }); return { kind: 'exception', exceptionId: id, state: 'open' };
    }
    if (operation === 'investigate' || operation === 'resolve') {
      const p = payload as z.infer<typeof exceptionNoteSchema>, row = db.prepare(`${exceptionSql} WHERE x.id=?`).get(p.exceptionId); if (!row) throw new AppError('NOT_FOUND', 404, 'Payment exception not found.');
      if (operation === 'resolve') verifier('resolve payment exceptions');
      const found = toException(db, row), state = operation === 'resolve' ? 'resolved' as const : 'investigating' as const;
      if (found.state === 'resolved') throw new AppError('EXCEPTION_RESOLVED', 409, 'This exception is already resolved. Report a new one if something else is wrong.');
      if (found.version !== p.expectedVersion) throw new AppError('VERSION_CONFLICT', 409, 'This exception changed. Reload and review its history.');
      if (operation === 'resolve' && found.kind === 'reused-reference') throw new AppError('PAYMENT_REVIEW_REQUIRED', 409, 'Decide the payment itself: verify it with a review, or mark it not received.');
      exceptionEvent(found.id, found.version + 1, state, p.note); appendAudit(db, command, { action: 'payment.' + operation, entityId: found.id, reason: p.note }); return { kind: 'exception', exceptionId: found.id, state };
    }
    const p = payload as z.infer<typeof drawerSchema>;
    if (drawer === 'none') throw new AppError('DRAWER_UNAVAILABLE', 409, 'No cash drawer is set up.');
    const approval = approve(drawerBinding(p.reason), 'open the drawer without a sale'), id = openDrawer(null, p.reason);
    appendAudit(db, command, { action: 'payment.open-drawer', entityId: id, reason: p.reason, ...approval }); return { kind: 'drawer', drawerEventId: id };
  });
}

const resultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('payment'), paymentId: z.string().uuid(), invoiceId: z.string().uuid(), state: z.enum(['pending', 'confirmed', 'rejected', 'reversed']), amountPaise: z.number().int(), changePaise: z.number().int().nullable(), balancePaise: z.number().int(), paymentVersion: z.number().int(), drawer: z.enum(['none', 'simulated']), replacementId: z.string().uuid().nullable() }).strict(),
  z.object({ kind: z.literal('exception'), exceptionId: z.string().uuid(), state: z.enum(['open', 'investigating', 'resolved']) }).strict(),
  z.object({ kind: z.literal('drawer'), drawerEventId: z.string().uuid() }).strict(),
]);
/** After a lost response: the committed result of this account's request, or null if it never committed. */
export function paymentOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): PaymentResult | null {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), key);
  const row = db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id, key), result = row ? resultSchema.safeParse(JSON.parse(String(row.result_json))) : null;
  return result?.success ? result.data : null;
}
