import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { readSession, validateCsrf, type AuthContext } from './auth.js';
import { executeCommand, appendAudit, type CommandContext } from './db/commands.js';
import { AppError } from './errors.js';
import { invoicedChargeIds, orderDependencies, orderRecord, recordOrderDependenciesInTransaction } from './orders.js';
import { authorizeDiscountInTransaction, discountAuthority, orderCalculationInput } from './billing.js';
import { calculateBill, splitBill } from './calculation.js';
import { currentSessionRoot } from './table-sessions.js';
import { creditedSql, openRefundSql, paidSql, refundedSql } from './ledger.js';
import { createPrintJobInTransaction, printerRoute, printEvent, readPrintJob, renderBillDocument } from './printing.js';
import { billingPreviewSchema, duplicateSchema, issueSchema, printDraftSchema, type AppliedDiscount, type BillCalculation, type BillDocument, type BillIdentity, type BillingPreview, type BillingResult, type InvoiceDetail, type InvoiceList, type InvoiceSummary, type Particulars, type SplitResult } from '../shared/billing-contracts.js';
import type { OrderRecord } from '../shared/order-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

const time = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
export function settingsAt(db: DatabaseSync, at: string) { const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at); return { version: Number(row?.version ?? 0), value: row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null }; }
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const parsed = schema.safeParse(raw); if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Check the billing request.', false, undefined, Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'request', issue.message]))); return parsed.data; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  // Sign-in is checked first so a missing session is reported as such.
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  if (!actor.capabilities.includes('billing.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have billing access.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before issuing bills.');
  return actor;
}

/** Destination as printed on bills: the table labels of the seated party, or takeaway. */
export function billDestination(db: DatabaseSync, order: Pick<OrderRecord, 'sessionId'>) {
  const root = order.sessionId ? currentSessionRoot(db, order.sessionId) : null;
  return root ? 'Table: ' + root.tables.map(table => table.label).join(', ') : 'Takeaway';
}

/**
 * Development proposal pending DEC-04/Q32: numbers are PREFIX/FY/NNNNNN, for example TEST/2627/000001. The financial year
 * follows the India-time issue date and the configured start month (April by default); April-start years are written as
 * the two-digit start and end years, calendar years in full. Each series restarts every year at the configured first number.
 */
export function financialYear(at: string, startMonth: number) {
  const local = new Date(Date.parse(at) + 19_800_000); // Asia/Kolkata is UTC+05:30 all year.
  const start = local.getUTCMonth() + 1 >= startMonth ? local.getUTCFullYear() : local.getUTCFullYear() - 1;
  return startMonth === 1 ? String(start) : String(start % 100).padStart(2, '0') + String((start + 1) % 100).padStart(2, '0');
}

/** Invoices and credit notes never share a number, even if a prefix is later reused for the other kind. */
export const highestSequence = (db: DatabaseSync, series: string, year: string) => Number(db.prepare('SELECT MAX(COALESCE((SELECT MAX(sequence) FROM invoices WHERE series=? AND financial_year=?),0),COALESCE((SELECT MAX(sequence) FROM credit_notes WHERE series=? AND financial_year=?),0)) n').get(series, year, series, year)!.n);

/** Whether a final invoice may be issued now, and the plain reason when not. Drafts never depend on this. */
export function issueReadiness(db: DatabaseSync, settings: RestaurantSettings | null) {
  const registration = settings?.financial.registration ?? 'pending';
  const refuse = (code: string, reason: string) => ({ available: false, reason, registration, code });
  if (!settings?.invoicing) return refuse('INVOICING_UNCONFIGURED', 'Set up the invoice series in Settings > Tax before issuing invoices.');
  if (!settings.identity.name || !settings.identity.address) return refuse('IDENTITY_UNCONFIGURED', 'Add the restaurant name and address in Settings > Restaurant before issuing invoices.');
  if (!db.prepare("SELECT 1 FROM active_business_day WHERE location_id='main'").get()) return refuse('DAY_REQUIRED', 'Open the business day before issuing invoices.');
  return { available: true, reason: null, registration, code: null };
}

export function identityOf(settings: RestaurantSettings | null): BillIdentity {
  const identity = settings?.identity, financial = settings?.financial;
  return { name: identity?.name ?? 'Restaurant name not set', address: identity?.address ?? 'Restaurant address not set', phone: identity?.phone ?? null, email: identity?.email ?? null, receiptText: identity?.receiptText ?? null, halalText: identity?.halalText ?? null, registration: financial?.registration ?? 'pending', registrationNumber: financial?.registrationNumber ?? null };
}

/** The current bill of what is not yet invoiced, calculated only from accepted order snapshots. */
export function billState(db: DatabaseSync, order: OrderRecord, discount: Parameters<typeof orderCalculationInput>[1], split: { id: string; lines: { lineId: string; quantity: number }[] }[] | null | undefined) {
  const deps = orderDependencies(db, order.id);
  const calculation = calculateBill(orderCalculationInput(order, discount, deps.work.orderChargesAllocated ? invoicedChargeIds(db, order.id) : undefined));
  return { deps, calculation, split: split ? splitBill(calculation, split) : null };
}

/** Invoices linked to an order, newest last. Balances come from the order's authoritative linked work. */
export function orderInvoices(db: DatabaseSync, orderId: string): InvoiceSummary[] {
  return db.prepare(`${summarySql} WHERE i.order_id=? ORDER BY i.ordinal`).all(orderId).map(row => summary(db, row));
}
export function invoiceSummary(db: DatabaseSync, id: string): InvoiceSummary { const row = db.prepare(`${summarySql} WHERE i.id=?`).get(id); if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.'); return summary(db, row); }
const summarySql = `SELECT i.*,${paidSql('confirmed')} confirmed_paise,${paidSql('pending')} pending_paise,${creditedSql} credited_paise,${refundedSql} refunded_paise,d.payload_json document_json,s.display_name issued_by FROM invoices i JOIN kitchen_documents d ON d.id=i.document_id JOIN staff s ON s.id=i.actor_id`;
function summary(db: DatabaseSync, row: Record<string, unknown>): InvoiceSummary {
  const document = JSON.parse(String(row.document_json)) as BillDocument, id = String(row.id);
  const linked = orderDependencies(db, String(row.order_id)).work.invoices.find(invoice => invoice.id === id), balancePaise = linked?.balancePaise ?? Number(row.payable_paise), confirmedPaise = Number(row.confirmed_paise);
  const creditedPaise = Number(row.credited_paise), refundedPaise = Number(row.refunded_paise), net = Number(row.payable_paise) - creditedPaise, received = confirmedPaise - refundedPaise;
  return { id, number: String(row.number), orderId: String(row.order_id), orderReference: document.orderReference, destination: document.destination, issuedAt: String(row.issued_at), issuedBy: String(row.issued_by), payablePaise: Number(row.payable_paise), balancePaise, confirmedPaise, pendingPaise: Number(row.pending_paise), creditedPaise, refundedPaise, refundDuePaise: Math.max(0, received - net), settlement: creditedPaise && net === 0 ? 'credited' : balancePaise === 0 ? 'paid' : received > 0 ? 'part-paid' : 'unpaid', origin: row.origin as InvoiceSummary['origin'], documentType: document.particulars.type, split: document.split };
}

type Child = { lines: BillCalculation['lines']; taxSummary: BillCalculation['taxSummary']; totals: BillCalculation['totals'] };
function children(calculation: BillCalculation, split: SplitResult | null): Child[] { return split ? split.children : [calculation]; }
// A split bill carries its share of the bill discount, against its own discountable amount.
function childDiscount(discount: AppliedDiscount | null, child: Child): AppliedDiscount | null {
  if (!discount || !child.totals.discountPaise) return null;
  const eligible = child.lines.flatMap(line => line.parts).filter(part => part.kind !== 'charge').reduce((sum, part) => sum + part.grossPaise, 0);
  return { ...discount, eligiblePaise: eligible, amountPaise: child.totals.discountPaise };
}
function insertDocument(db: DatabaseSync, document: BillDocument, actorId: string) {
  db.prepare('INSERT INTO kitchen_documents(id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,NULL,?,NULL,?,?,?,?)').run(document.id, document.kind, document.dayId, document.orderId, document.reference, document.at, actorId, JSON.stringify(document)); printEvent(db, document.at);
}
function loadOrder(db: DatabaseSync, orderId: string, expectedVersion: number) {
  if (!db.prepare('SELECT 1 FROM orders WHERE id=?').get(orderId)) throw new AppError('NOT_FOUND', 404, 'Order not found.');
  const order = orderRecord(db, orderId);
  if (order.status === 'cancelled') throw new AppError('ORDER_NOT_BILLABLE', 422, 'A cancelled order cannot be billed.');
  if (order.version !== expectedVersion) throw new AppError('VERSION_CONFLICT', 409, 'This order changed. Reload it and review the bill again.');
  return order;
}

/** Read-only, server-side calculation of what remains to bill on a saved order. Nothing is stored and no number is allocated. */
export function previewBill(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext): BillingPreview {
  access(db, config, token, ctx, false, csrf);
  const input = parse(billingPreviewSchema, raw), at = time(ctx), order = loadOrder(db, input.orderId, input.expectedVersion), current = settingsAt(db, at);
  const state = billState(db, order, input.discount, input.split), readiness = issueReadiness(db, current.value);
  return { orderId: order.id, orderReference: order.reference, orderVersion: order.version, calculatedAt: at, calculation: state.calculation, authority: discountAuthority(current.value?.limits, state.calculation, order), previewOnly: true, split: state.split, invoices: orderInvoices(db, order.id), destination: billDestination(db, order), issue: { available: readiness.available, reason: readiness.reason, registration: readiness.registration } };
}

export function billingOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, operation: string, raw: unknown, ctx: AuthContext): BillingResult {
  const actor = access(db, config, token, ctx, true, csrf), at = time(ctx);
  const schema = operation === 'issue' ? issueSchema : operation === 'print-draft' ? printDraftSchema : operation === 'duplicate' ? duplicateSchema : null;
  if (!schema) throw new AppError('NOT_FOUND', 404, 'Billing operation not found.');
  const envelope = parse(z.object({ payload: z.unknown(), approvalToken: z.string().max(128).nullable() }).strict(), raw);
  const checked = parse(schema as z.ZodType<unknown>, envelope.payload);
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => at, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  return executeCommand(db, command, 'billing.' + operation, schema as z.ZodType<unknown>, checked, (payload): BillingResult => {
    const current = settingsAt(db, at);
    if (operation === 'duplicate') {
      const p = payload as z.infer<typeof duplicateSchema>, row = db.prepare('SELECT i.id,i.number,d.payload_json FROM invoices i JOIN kitchen_documents d ON d.id=i.document_id WHERE i.id=?').get(p.invoiceId);
      if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.');
      // The stored snapshot is reprinted as it was issued; only the printer route is current.
      const printJobId = createPrintJobInTransaction(db, JSON.parse(String(row.payload_json)) as BillDocument, printerRoute(current.value, 'counter'), actor.staff.id, at, p.reason, true);
      appendAudit(db, command, { action: 'billing.duplicate', entityId: p.invoiceId, reason: p.reason });
      return { kind: 'duplicate-queued', invoiceId: p.invoiceId, number: String(row.number), printJobId };
    }
    const p = payload as z.infer<typeof issueSchema> & z.infer<typeof printDraftSchema>, order = loadOrder(db, p.orderId, p.expectedVersion);
    const readiness = issueReadiness(db, current.value);
    if (operation === 'issue' && readiness.code) throw new AppError(readiness.code, 409, readiness.reason!);
    if (operation === 'issue' && p.particulars.type === 'business' && readiness.registration !== 'registered') throw new AppError('B2B_UNAVAILABLE', 409, 'Business invoices with a customer registration number need registered billing in Settings > Tax.');
    const state = billState(db, order, p.discount, p.split);
    if (state.calculation.token !== p.previewToken) throw new AppError('PREVIEW_CONFLICT', 409, 'The bill changed since it was previewed. Review the new bill before continuing.');
    const authority = discountAuthority(current.value?.limits, state.calculation, order), parts = children(state.calculation, state.split), destination = billDestination(db, order);
    const base = (child: Child, index: number) => ({ orderId: order.id, orderReference: order.reference, destination, at, actor: actor.staff.loginId, identity: identityOf(current.value), origin: state.calculation.origin, environment: config.environment, financial: state.calculation.financial, split: state.split ? { index: index + 1, count: parts.length } : null, lines: child.lines, taxSummary: child.taxSummary, totals: child.totals, discount: childDiscount(state.calculation.discount, child) });

    if (operation === 'print-draft') {
      const route = printerRoute(current.value, 'counter'), previous = Number(db.prepare("SELECT COUNT(*) n FROM kitchen_documents WHERE order_id=? AND kind='draft-bill'").get(order.id)!.n);
      const documents: BillDocument[] = parts.map((child, index) => ({ ...base(child, index), id: randomUUID(), kind: 'draft-bill', reference: `DRAFT/${order.reference}/${previous + index + 1}`, dayId: order.dayId, invoiceId: null, particulars: { type: 'standard', customerName: null }, discountNeedsApproval: authority.requiresApproval, invoice: null }));
      const printJobIds = documents.map(document => { insertDocument(db, document, actor.staff.id); return createPrintJobInTransaction(db, document, route, actor.staff.id, at, 'Draft bill for review. Not an invoice.'); });
      appendAudit(db, command, { action: 'billing.print-draft', entityId: order.id, reason: `Draft bill printed: ${documents.map(d => d.reference).join(', ')}.`.slice(0, 500) });
      return { kind: 'draft-printed', orderId: order.id, references: documents.map(d => d.reference), printJobIds };
    }

    // Final issue: the approval (if any), every number, document, allocation and order link commit together or not at all.
    const approval = authorizeDiscountInTransaction(db, actor.staff.id, authority, envelope.approvalToken, ctx);
    const invoicing = current.value!.invoicing!, year = financialYear(at, invoicing.yearStartMonth), dayId = String(db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get()!.day_id);
    const highest = highestSequence(db, invoicing.prefix, year);
    const particulars: Particulars = p.particulars, route = printerRoute(current.value, 'counter');
    const issued = parts.map((child, index) => {
      const sequence = Math.max(highest + 1, invoicing.firstNumber) + index;
      if (sequence > 999_999) throw new AppError('INVOICE_LIMIT', 422, 'This invoice series has reached 999999 for the year. Start a new series in Settings > Tax.');
      const id = randomUUID(), number = `${invoicing.prefix}/${year}/${String(sequence).padStart(6, '0')}`;
      const document: BillDocument = { ...base(child, index), id: randomUUID(), kind: 'invoice', reference: number, dayId, invoiceId: id, particulars, discountNeedsApproval: false, invoice: { number, series: invoicing.prefix, financialYear: year, sequence, settingsVersion: current.version, calculationToken: state.calculation.token, rules: state.calculation.rules } };
      renderBillDocument(document, route.columns, false); // every issued invoice must be printable
      insertDocument(db, document, actor.staff.id);
      db.prepare('INSERT INTO invoices(id,number,series,financial_year,sequence,order_id,day_id,document_id,issued_at,actor_id,payable_paise,origin,payload_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, number, invoicing.prefix, year, sequence, order.id, dayId, document.id, at, actor.staff.id, child.totals.payablePaise, document.origin, JSON.stringify({ documentType: particulars.type, split: document.split, calculationToken: state.calculation.token, rules: state.calculation.rules, settingsVersion: current.version }));
      for (const line of child.lines) db.prepare('INSERT INTO invoice_allocations VALUES (?,?,?,?)').run(id, order.id, line.id, line.quantity);
      const printJobId = p.print ? createPrintJobInTransaction(db, document, route, actor.staff.id, at, 'Invoice receipt.') : null;
      appendAudit(db, command, { action: 'billing.issue', entityId: id, reason: `Invoice ${number} issued.`, ...(approval ? { approverId: approval.approverId, approval: { approvalId: approval.approvalId, action: 'billing.discount', entityVersion: order.version, amountPaise: state.calculation.discount!.amountPaise } } : {}) });
      return { id, number, payablePaise: child.totals.payablePaise, printJobId, lines: child.lines };
    });
    const allocated = new Map<string, number>();
    for (const line of issued.flatMap(invoice => invoice.lines)) allocated.set(line.id, (allocated.get(line.id) ?? 0) + line.quantity);
    const work = state.deps.work;
    const linked = recordOrderDependenciesInTransaction(db, config, order.id, order.version, state.deps.version, {
      ...work,
      lineFacts: order.lines.map(line => { const fact = work.lineFacts.find(f => f.lineId === line.id); return { lineId: line.id, sentQuantity: fact?.sentQuantity ?? 0, allocatedQuantity: (fact?.allocatedQuantity ?? 0) + (allocated.get(line.id) ?? 0) }; }),
      orderChargesAllocated: work.orderChargesAllocated || [...allocated.keys()].some(ref => ref.startsWith('charge:')),
      invoices: [...work.invoices, ...issued.map(invoice => ({ id: invoice.id, number: invoice.number, balancePaise: invoice.payablePaise }))],
    }, command, { action: 'invoice-issued', reason: `Invoice ${issued.map(i => i.number).join(', ')} issued.`.slice(0, 500) });
    return { kind: 'issued', orderId: order.id, version: linked.version, invoices: issued.map(({ id, number, payablePaise }) => ({ id, number, payablePaise })), printJobIds: issued.flatMap(i => i.printJobId ? [i.printJobId] : []) };
  });
}

const resultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('issued'), orderId: z.string().uuid(), version: z.number().int().positive(), invoices: z.array(z.object({ id: z.string().uuid(), number: z.string(), payablePaise: z.number().int().nonnegative() }).strict()), printJobIds: z.array(z.string().uuid()) }).strict(),
  z.object({ kind: z.literal('draft-printed'), orderId: z.string().uuid(), references: z.array(z.string()), printJobIds: z.array(z.string().uuid()) }).strict(),
  z.object({ kind: z.literal('duplicate-queued'), invoiceId: z.string().uuid(), number: z.string(), printJobId: z.string().uuid() }).strict(),
]);
/** After a lost response: the committed result of this account's request, or null if it never committed. */
export function billingOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): BillingResult | null {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), key);
  const row = db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id, key);
  if (!row) return null;
  const result = resultSchema.safeParse(JSON.parse(String(row.result_json)));
  return result.success ? result.data : null;
}

const querySchema = z.object({ before: z.number().int().positive().safe().optional(), query: z.string().trim().max(40).regex(/^[\x20-\x7e]*$/, 'Use printable English characters.').nullable(), tradingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid business date.').nullable().optional(), status: z.enum(['all', 'outstanding', 'pending', 'paid', 'credited', 'refund-due']).default('all') }).strict();
// What an invoice still asks for after credits, and what is held for it after completed refunds.
const owed = `(i.payable_paise-${creditedSql})`, held = `(${paidSql('confirmed')}-${refundedSql})`;
/** Newest first; optional search by invoice number or order reference, payment status, and the business day the invoice was issued in. */
export function listInvoices(db: DatabaseSync, config: Config, token: string, raw: { before: number | undefined; query: string | null; tradingDate?: string | null; status?: string }, ctx: AuthContext): InvoiceList {
  access(db, config, token, ctx); const input = parse(querySchema as z.ZodType<z.output<typeof querySchema>>, raw), q = input.query ? `%${input.query.replace(/[\\%_]/g, c => '\\' + c)}%` : null, day = input.tradingDate ?? null;
  const rows = db.prepare(`${summarySql} JOIN orders o ON o.id=i.order_id JOIN business_days bd ON bd.id=i.day_id WHERE (? IS NULL OR i.ordinal<?) AND (? IS NULL OR i.number LIKE ? ESCAPE '\\' OR o.reference LIKE ? ESCAPE '\\') AND (? IS NULL OR bd.trading_date=?) AND (?='all' OR (?='outstanding' AND ${owed}>${held}) OR (?='pending' AND ${paidSql('pending')}>0) OR (?='paid' AND ${owed}<=${held} AND (${owed}>0 OR i.payable_paise=0)) OR (?='credited' AND ${creditedSql}>0) OR (?='refund-due' AND (${held}>${owed} OR ${openRefundSql}>0))) ORDER BY i.ordinal DESC LIMIT 51`).all(input.before ?? null, input.before ?? null, q, q, q, day, day, input.status, input.status, input.status, input.status, input.status, input.status);
  return { invoices: rows.slice(0, 50).map(row => summary(db, row)), beforeOrdinal: rows.length > 50 ? Number(rows[49].ordinal) : null };
}
export function readInvoice(db: DatabaseSync, config: Config, token: string, id: string, ctx: AuthContext): InvoiceDetail {
  access(db, config, token, ctx); parse(z.string().uuid(), id);
  const row = db.prepare(`${summarySql} WHERE i.id=?`).get(id);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.');
  const snapshot = JSON.parse(String(row.document_json)) as BillDocument, columns = printerRoute(settingsAt(db, time(ctx)).value, 'counter').columns;
  const jobs = db.prepare('SELECT id FROM print_jobs WHERE document_id=? ORDER BY ordinal DESC LIMIT 20').all(String(row.document_id)).map(job => readPrintJob(db, String(job.id)));
  return { ...summary(db, row), snapshot, text: renderBillDocument(snapshot, columns, false), duplicateText: renderBillDocument(snapshot, columns, true), printJobs: jobs.map(job => ({ id: job.id, state: job.state, duplicate: job.duplicate, requestedAt: job.requestedAt })) };
}
