import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { consumeApprovalInTransaction, readSession, validateCsrf, type AuthContext } from './auth.js';
import { backupHealth, closeCoverage, requestBackupInTransaction } from './backup.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { activeDay } from './day-scope.js';
import { AppError } from './errors.js';
import { openRefunds, refundsDue } from './ledger.js';
import { invoicedChargeIds, orderDependencies, orderRecord } from './orders.js';
import { dayTotals } from './payments.js';
import { currentSessionRoot } from './table-sessions.js';
import { formatPaise } from '../shared/money.js';
import type { ApprovalBinding, SessionView } from '../shared/auth-contracts.js';
import { refundDestinations } from '../shared/correction-contracts.js';
import { closeBinding, closePreviewSchema, closeReason, closeSchema, movementBinding, movementCorrectionBinding, movementCorrectionSchema, movementLabel, movementSchema, type CarriedItem, type CashMovement, type CashView, type CloseHistory, type CloseItem, type CloseItemKind, type ClosePreview, type ClosePreviewInput, type CloseRecord, type CloseSnapshot, type CloseSummary, type CloseTotals, type DayCloseResult, type DrawerCash } from '../shared/day-close-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

const time = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
const money = (paise: number) => `INR ${formatPaise(paise)}`;
const current = (db: DatabaseSync, at: string) => { const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at); return { version: Number(row?.version ?? 0), value: row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null }; };
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const parsed = schema.safeParse(raw); if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Check the cash and closing details.', false, undefined, Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'request', issue.message]))); return parsed.data; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  if (!actor.capabilities.includes('business-day.view') || !actor.capabilities.includes('billing.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have access to the cash drawer or day close.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before recording cash or closing a day.');
  return actor;
}
/** Development proposal pending DEC-07: only the owner counts and closes until the owner allows operators to. */
export const mayClose = (actor: SessionView, settings: RestaurantSettings | null) => actor.staff.role === 'owner' || (actor.staff.role === 'operator' && settings?.limits.businessDayCloser === 'operator');
const closer = (db: DatabaseSync, actor: SessionView, at: string) => { if (!mayClose(actor, current(db, at).value)) throw new AppError('FORBIDDEN', 403, 'Only the owner can close the day under the current policy.'); };

// ---- The drawer ----
const movementTotal = (db: DatabaseSync, dayId: string, kind: string) => Number(db.prepare('SELECT COALESCE(SUM(CASE WHEN corrects_id IS NULL THEN amount_paise ELSE -amount_paise END),0) n FROM cash_movements WHERE day_id=? AND kind=?').get(dayId, kind)!.n);
/**
 * Cash postings of this day that only correct an entry first confirmed on another day, followed back through every replacement.
 * That cash was handled, and counted, on the earlier day; including it here would show a difference that never happened.
 */
function earlierDayCash(db: DatabaseSync, dayId: string) {
  const first = db.prepare("WITH RECURSIVE chain(id,replaces_id) AS (SELECT id,replaces_id FROM payments WHERE id=? UNION ALL SELECT p.id,p.replaces_id FROM payments p JOIN chain c ON p.id=c.replaces_id) SELECT e.day_id FROM chain c JOIN payment_events e ON e.payment_id=c.id AND e.state='confirmed' WHERE c.replaces_id IS NULL");
  return db.prepare("SELECT p.id,CASE e.state WHEN 'confirmed' THEN p.amount_paise ELSE -p.amount_paise END paise FROM payment_events e JOIN payments p ON p.id=e.payment_id WHERE e.day_id=? AND p.method='cash' AND (e.state='reversed' OR (e.state='confirmed' AND p.replaces_id IS NOT NULL))").all(dayId)
    .reduce((sum, row) => String(first.get(String(row.id))?.day_id ?? dayId) === dayId ? sum : sum + Number(row.paise), 0);
}
export function drawerCash(db: DatabaseSync, dayId: string): DrawerCash {
  const totals = dayTotals(db, dayId), openingFloatPaise = Number(db.prepare('SELECT opening_float_paise n FROM business_days WHERE id=?').get(dayId)!.n), earlierDayPaise = earlierDayCash(db, dayId), paidInPaise = movementTotal(db, dayId, 'paid-in'), paidOutPaise = movementTotal(db, dayId, 'paid-out');
  return { openingFloatPaise, collectedPaise: totals.cashPaise, earlierDayPaise, paidInPaise, paidOutPaise, refundedPaise: totals.cashRefundedPaise, expectedPaise: openingFloatPaise + totals.cashPaise - earlierDayPaise + paidInPaise - totals.cashRefundedPaise - paidOutPaise };
}
const movementSql = 'SELECT m.*,s.display_name by_name,a.display_name approver,(SELECT c.id FROM cash_movements c WHERE c.corrects_id=m.id) corrected_by FROM cash_movements m JOIN staff s ON s.id=m.actor_id LEFT JOIN staff a ON a.id=m.approver_id';
const toMovement = (row: Record<string, unknown>): CashMovement => ({ id: String(row.id), kind: row.kind as CashMovement['kind'], category: String(row.category), amountPaise: Number(row.amount_paise), reason: String(row.reason), at: String(row.created_at), by: String(row.by_name), approvedBy: row.approver ? String(row.approver) : null, correctsId: row.corrects_id ? String(row.corrects_id) : null, correctedById: row.corrected_by ? String(row.corrected_by) : null });
export function readCash(db: DatabaseSync, config: Config, token: string, ctx: AuthContext): CashView {
  const actor = access(db, config, token, ctx), settings = current(db, time(ctx)).value, dayId = activeDay(db);
  return { day: dayId ? { id: dayId, tradingDate: String(db.prepare('SELECT trading_date FROM business_days WHERE id=?').get(dayId)!.trading_date) } : null, movements: dayId ? db.prepare(`${movementSql} WHERE m.day_id=? ORDER BY m.ordinal DESC`).all(dayId).map(toMovement) : [], drawer: dayId && (actor.capabilities.includes('reports.view') || mayClose(actor, settings)) ? drawerCash(db, dayId) : null, approvalLimitPaise: settings?.day.cashMovementApprovalPaise ?? null };
}

// ---- Unfinished work ----
type Outstanding = Omit<CloseItem, 'carriedFrom'>;
interface LastClose { id: string; tradingDate: string; items: Map<string, CarriedItem> }
const itemKey = (item: Pick<CloseItem, 'kind' | 'id'>) => `${item.kind}:${item.id}`;
function lastCarried(db: DatabaseSync): LastClose | null {
  const close = db.prepare('SELECT c.id,d.trading_date FROM business_day_closes c JOIN business_days d ON d.id=c.day_id ORDER BY c.ordinal DESC LIMIT 1').get();
  if (!close) return null;
  const tradingDate = String(close.trading_date);
  return { id: String(close.id), tradingDate, items: new Map(savedItems(db, String(close.id)).map(item => [itemKey(item), { ...item, carriedFrom: item.carriedFrom ?? tradingDate }])) };
}
const savedItems = (db: DatabaseSync, closeId: string): CarriedItem[] => db.prepare("SELECT i.payload_json,s.display_name,json_extract(c.payload_json,'$.carryReason') reason FROM business_day_close_items i JOIN business_day_closes c ON c.id=i.close_id JOIN staff s ON s.id=i.responsible_id WHERE i.close_id=? ORDER BY i.ordinal").all(closeId).map(row => ({ ...JSON.parse(String(row.payload_json)) as CloseItem, responsible: String(row.display_name), reason: String(row.reason) }));
/** Orders that can have unfinished work: this day's, any changed since it opened, and those carried by the last close. */
function candidateOrders(db: DatabaseSync, last: LastClose | null) {
  const carried = [...last?.items.values() ?? []].filter(item => item.kind === 'order').map(item => item.id), day = activeDay(db);
  return db.prepare("SELECT id FROM orders WHERE day_id=? OR id IN (SELECT value FROM json_each(?)) OR id IN (SELECT order_id FROM order_revisions WHERE created_at>=(SELECT opened_at FROM business_days WHERE id=?)) ORDER BY ordinal").all(day, JSON.stringify(carried), day).map(row => String(row.id));
}
function orderWork(db: DatabaseSync, id: string): { item: Outstanding | null; sent: boolean } {
  const order = orderRecord(db, id), work = orderDependencies(db, id).work, sent = work.unresolvedKitchen > 0;
  if (order.status === 'cancelled') return { item: null, sent: false };
  // An item credited for good will not be cooked any more, although it stays on the order and its invoice.
  const credited = new Map(db.prepare("SELECT line_ref,SUM(quantity) n FROM credit_lines WHERE order_id=? AND next='final' GROUP BY line_ref").all(id).map(row => [String(row.line_ref), Number(row.n)])), charges = invoicedChargeIds(db, id);
  const unsent = order.lines.reduce((sum, line) => sum + Math.max(0, line.quantity - line.sentQuantity - (credited.get(line.id) ?? 0)), 0), unbilled = order.lines.reduce((sum, line) => sum + Math.max(0, line.quantity - line.allocatedQuantity), 0) + order.charges.filter(charge => !charges.has(charge.id)).length, amountPaise = work.invoices.reduce((sum, invoice) => sum + invoice.balancePaise, 0);
  const parts = [order.status === 'held' && 'on hold', unsent && `${unsent} not sent to the kitchen`, unbilled && `${unbilled} not billed`, amountPaise && `${money(amountPaise)} to pay`].filter(Boolean);
  return { item: parts.length ? { kind: 'order', id, reference: order.reference, detail: parts.join(', '), amountPaise } : null, sent };
}
function outstanding(db: DatabaseSync, last = lastCarried(db)): { items: Outstanding[]; sentOrders: number } {
  const orders = candidateOrders(db, last).map(id => orderWork(db, id));
  const items: Outstanding[] = [
    ...orders.flatMap(order => order.item ? [order.item] : []),
    ...db.prepare('SELECT DISTINCT session_id FROM table_assignments ORDER BY session_id').all().map((row): Outstanding => { const session = currentSessionRoot(db, String(row.session_id)); return { kind: 'table', id: session.id, reference: session.tables.map(table => table.label).join(', '), detail: `${session.guests} guest${session.guests === 1 ? '' : 's'} not marked as left`, amountPaise: 0 }; }),
    ...db.prepare("SELECT p.id,p.amount_paise,i.number,o.reference FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN orders o ON o.id=p.order_id WHERE (SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1)='pending' ORDER BY p.ordinal").all().map((row): Outstanding => ({ kind: 'upi', id: String(row.id), reference: String(row.number), detail: `UPI not verified, order ${row.reference}`, amountPaise: Number(row.amount_paise) })),
    ...openRefunds(db).map((refund): Outstanding => ({ kind: 'refund', id: refund.id, reference: refund.invoiceNumber, detail: `Refund ${refund.state}, ${refundDestinations[refund.destination].toLowerCase()}`, amountPaise: refund.amountPaise })),
    ...refundsDue(db).map((due): Outstanding => ({ kind: 'refund-due', id: due.invoiceId, reference: due.invoiceNumber, detail: `More was received than the invoice charges, order ${due.orderReference}`, amountPaise: due.duePaise })),
    ...db.prepare("SELECT x.id,x.kind,x.payload_json,i.number,p.amount_paise FROM payment_exceptions x LEFT JOIN payments p ON p.id=x.payment_id LEFT JOIN invoices i ON i.id=p.invoice_id WHERE (SELECT v.state FROM payment_exception_events v WHERE v.exception_id=x.id ORDER BY v.version DESC LIMIT 1)<>'resolved' ORDER BY x.ordinal").all().map((row): Outstanding => { const detail = JSON.parse(String(row.payload_json)) as { statementPaise: number | null; reference: string | null }; return { kind: 'payment-exception', id: String(row.id), reference: String(row.number ?? detail.reference ?? 'Statement receipt'), detail: row.kind === 'reused-reference' ? 'Reference used more than once' : 'Differs from the merchant statement', amountPaise: Number(row.amount_paise ?? detail.statementPaise ?? 0) }; }),
    ...db.prepare("SELECT j.id,d.reference,r.state FROM print_jobs j JOIN kitchen_documents d ON d.id=j.document_id JOIN print_revisions r ON r.job_id=j.id AND r.version=(SELECT MAX(v.version) FROM print_revisions v WHERE v.job_id=j.id) WHERE r.state IN ('failed','uncertain') ORDER BY j.ordinal").all().map((row): Outstanding => ({ kind: 'print', id: String(row.id), reference: String(row.reference), detail: row.state === 'failed' ? 'Print failed' : 'Not known whether it printed', amountPaise: 0 })),
  ];
  return { items, sentOrders: orders.filter(order => order.sent).length };
}
/** What the last close allowed to stay open and still is, with who took it over. */
export function carriedWork(db: DatabaseSync): CarriedItem[] {
  const last = lastCarried(db); if (!last?.items.size) return [];
  return outstanding(db, last).items.flatMap(item => { const saved = last.items.get(itemKey(item)); return saved ? [{ ...item, carriedFrom: saved.carriedFrom, responsible: saved.responsible, reason: saved.reason }] : []; });
}

// ---- Closing ----
function preview(db: DatabaseSync, config: Config, input: ClosePreviewInput, at: string): ClosePreview {
  const dayId = activeDay(db); if (!dayId || dayId !== input.dayId) throw new AppError('DAY_CONFLICT', 409, 'This business day is no longer open. Reload to see what was saved.');
  const settings = current(db, at).value, day = db.prepare('SELECT trading_date,opened_at,opener_name FROM business_days WHERE id=?').get(dayId)!, last = lastCarried(db), work = outstanding(db, last), drawer = drawerCash(db, dayId), rows = (table: 'orders' | 'invoices' | 'credit_notes') => Number(db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE day_id=?`).get(dayId)!.n);
  const staffOptions = db.prepare("SELECT id,display_name FROM staff WHERE active=1 AND role IN ('owner','operator') ORDER BY display_name,id").all().map(row => ({ id: String(row.id), name: String(row.display_name) })), responsible = input.responsibleId ? staffOptions.find(staff => staff.id === input.responsibleId) : null;
  if (responsible === undefined) throw new AppError('STAFF_UNAVAILABLE', 422, 'Choose an active owner or operator to take over the open work.', false, undefined, { responsibleId: 'Choose an active owner or operator.' });
  const totals: CloseTotals = { ...dayTotals(db, dayId), orders: rows('orders'), invoices: rows('invoices'), creditNotes: rows('credit_notes') };
  const items = work.items.map((item): CloseItem => ({ ...item, carriedFrom: last?.items.get(itemKey(item))?.carriedFrom ?? null }));
  const varianceLimitPaise = settings?.day.varianceLimitPaise ?? null, variancePaise = input.countedPaise === null ? null : input.countedPaise - drawer.expectedPaise, varianceNeedsApproval = variancePaise !== null && Math.abs(variancePaise) > (varianceLimitPaise ?? 0);
  const policy = settings?.day.carryForward === 'approved-exceptions' ? 'approved-exceptions' : 'block';
  const pending = [...(!settings || settings.day.carryForward === 'pending' ? ['Carrying open work to the next day is not decided, so it blocks closing.'] : []), ...(varianceLimitPaise === null ? ['No limit is set for a cash difference, so any difference needs the owner.'] : [])];
  const health = backupHealth(db, config, at), printsWaiting = Number(db.prepare("SELECT COUNT(*) n FROM print_jobs j JOIN print_revisions r ON r.job_id=j.id AND r.version=(SELECT MAX(v.version) FROM print_revisions v WHERE v.job_id=j.id) WHERE r.state IN ('pending','sending')").get()!.n);
  const token = createHash('sha256').update(JSON.stringify({ input, drawer, totals, items, policy, varianceLimitPaise })).digest('hex');
  return { dayId, tradingDate: String(day.trading_date), openedAt: String(day.opened_at), openedBy: String(day.opener_name), drawer, totals, countedPaise: input.countedPaise, variancePaise, varianceLimitPaise, varianceNeedsApproval, items, policy, pending, blocked: items.length > 0 && policy === 'block', needsApproval: varianceNeedsApproval || items.length > 0, responsible, staffOptions, notices: { sentOrders: work.sentOrders, printsWaiting, backup: { healthy: health.state === 'healthy', detail: health.detail } }, token, previewOnly: true };
}
export function previewClose(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext): ClosePreview {
  const actor = access(db, config, token, ctx, false, csrf), at = time(ctx); closer(db, actor, at); return preview(db, config, parse(closePreviewSchema, raw), at);
}

const schemas = { 'cash-movement': movementSchema, 'correct-cash-movement': movementCorrectionSchema, close: closeSchema } as const;
type Operation = keyof typeof schemas;
export function dayCloseOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, name: string, raw: unknown, ctx: AuthContext): DayCloseResult {
  const actor = access(db, config, token, ctx, true, csrf), at = time(ctx);
  if (!Object.hasOwn(schemas, name)) throw new AppError('NOT_FOUND', 404, 'Cash operation not found.');
  const operation = name as Operation, schema = schemas[operation] as unknown as z.ZodType<unknown>; if (operation === 'close') closer(db, actor, at);
  const envelope = parse(z.object({ payload: z.unknown(), approvalToken: z.string().max(128).nullable() }).strict(), raw), checked = parse(schema, envelope.payload);
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => at, id: ctx.id, authorize: () => { const fresh = access(db, config, token, ctx, true); if (operation === 'close') closer(db, fresh, at); } };
  return executeCommand(db, command, 'business-day.' + operation, schema, checked, (payload): DayCloseResult => {
    const settings = current(db, at), today = activeDay(db);
    const approve = (binding: ApprovalBinding, what: string) => {
      if (!envelope.approvalToken) throw new AppError('APPROVAL_REQUIRED', 403, `Fresh owner approval is required to ${what}.`);
      const grant = consumeApprovalInTransaction(db, envelope.approvalToken, actor.staff.id, binding, ctx);
      return { approverId: grant.approverId, approval: { approvalId: grant.approvalId, action: binding.action, entityVersion: binding.entityVersion, amountPaise: binding.amountPaise ?? null } };
    };
    const insert = (movement: { kind: string; category: string; amountPaise: number; reason: string }, correctsId: string | null, approverId: string | null) => { const id = randomUUID(); db.prepare('INSERT INTO cash_movements(id,day_id,kind,category,amount_paise,reason,corrects_id,approver_id,created_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, today, movement.kind, movement.category, movement.amountPaise, movement.reason, correctsId, approverId, at, actor.staff.id); return id; };
    if (operation === 'cash-movement') {
      const p = payload as z.infer<typeof movementSchema>;
      if (!today) throw new AppError('DAY_REQUIRED', 409, 'Open the business day before recording cash.');
      if (p.dayId !== today) throw new AppError('DAY_CONFLICT', 409, 'Another business day is open now. Reload before recording cash.');
      if (p.kind === 'paid-out' && p.amountPaise > drawerCash(db, today).expectedPaise) throw new AppError('EXCEEDS_DRAWER', 409, 'This is more than the drawer should hold. Record any missing cash first.', false, undefined, { amountPaise: 'Enter no more than the drawer should hold.' });
      const limit = settings.value?.day.cashMovementApprovalPaise ?? null, approval = limit === null || p.amountPaise > limit ? approve(movementBinding(p), p.kind === 'paid-in' ? 'put this cash in' : 'take this cash out') : null, movementId = insert(p, null, approval?.approverId ?? null);
      appendAudit(db, command, { action: `cash-movement.${p.kind}`, entityId: movementId, reason: `${movementLabel(p.kind, p.category)}, ${money(p.amountPaise)}: ${p.reason}`, ...approval }); return { kind: 'movement', movementId, dayId: today };
    }
    if (operation === 'correct-cash-movement') {
      const p = payload as z.infer<typeof movementCorrectionSchema>, row = db.prepare(`${movementSql} WHERE m.id=?`).get(p.movementId); if (!row) throw new AppError('NOT_FOUND', 404, 'Cash movement not found.');
      const movement = toMovement(row);
      if (String(row.day_id) !== today) throw new AppError('DAY_CLOSED', 409, 'That day is closed and its count already includes this entry. Its cash difference is where the mistake shows.');
      if (movement.correctsId || movement.correctedById) throw new AppError('ALREADY_CORRECTED', 409, 'This entry is already cancelled. Record a new movement if one is needed.');
      const approval = approve(movementCorrectionBinding(movement, p.reason), 'cancel this cash entry'), movementId = insert({ ...movement, reason: p.reason }, movement.id, approval.approverId);
      appendAudit(db, command, { action: 'cash-movement.corrected', entityId: movementId, reason: p.reason, ...approval }); return { kind: 'movement', movementId, dayId: today! };
    }
    const p = payload as z.infer<typeof closeSchema>, now = preview(db, config, { dayId: p.dayId, countedPaise: p.countedPaise, responsibleId: p.responsibleId }, at), variancePaise = now.variancePaise!;
    if (now.token !== p.previewToken) throw new AppError('PREVIEW_CONFLICT', 409, 'Payments or open work changed since this check. Review the new figures before closing.');
    if (now.blocked) throw new AppError('CLOSE_BLOCKED', 409, `${now.items.length} item${now.items.length === 1 ? ' is' : 's are'} still open. Finish them, or let the owner allow approved exceptions in Settings.`);
    if (!now.items.length && (p.responsibleId || p.carryReason)) throw new AppError('INVALID_REQUEST', 422, 'Nothing is open, so nothing can be carried forward.');
    if (now.items.length && !p.responsibleId) throw new AppError('RESPONSIBLE_REQUIRED', 422, 'Choose who takes over the open work.', false, undefined, { responsibleId: 'Choose who takes over the open work.' });
    if (now.items.length && !p.carryReason) throw new AppError('REASON_REQUIRED', 422, 'Say why the open work is carried forward.', false, undefined, { carryReason: 'Say why it stays open.' });
    if (now.varianceNeedsApproval && !p.varianceReason) throw new AppError('REASON_REQUIRED', 422, 'Explain the cash difference.', false, undefined, { varianceReason: 'Explain the difference.' });
    const approval = now.needsApproval ? approve(closeBinding(now, p.varianceReason, p.carryReason), 'close with these exceptions') : null, closeId = randomUUID();
    const snapshot: CloseSnapshot = { drawer: now.drawer, totals: now.totals, countedPaise: p.countedPaise, variancePaise, varianceLimitPaise: now.varianceLimitPaise, varianceReason: p.varianceReason, carryReason: p.carryReason, policy: now.policy, pending: now.pending, notices: now.notices, settingsVersion: settings.version, token: now.token };
    // The request for a copy is part of this close. The copy itself runs afterwards and cannot undo it.
    const backupRunId = requestBackupInTransaction(db, 'close', actor.staff.id, at);
    db.prepare('INSERT INTO business_day_closes(id,day_id,closed_at,actor_id,approver_id,backup_run_id,expected_paise,counted_paise,payload_json) VALUES (?,?,?,?,?,?,?,?,?)').run(closeId, now.dayId, at, actor.staff.id, approval?.approverId ?? null, backupRunId, now.drawer.expectedPaise, p.countedPaise, JSON.stringify(snapshot));
    for (const item of now.items) db.prepare('INSERT INTO business_day_close_items(close_id,kind,entity_id,responsible_id,payload_json) VALUES (?,?,?,?,?)').run(closeId, item.kind, item.id, p.responsibleId, JSON.stringify(item));
    db.prepare("DELETE FROM active_business_day WHERE location_id='main' AND day_id=?").run(now.dayId);
    appendAudit(db, command, { action: 'business-day.closed', entityId: now.dayId, reason: closeReason(p.varianceReason, p.carryReason), ...approval });
    return { kind: 'close', closeId, dayId: now.dayId, tradingDate: now.tradingDate, variancePaise, carried: now.items.length, backupRunId };
  });
}

// ---- Saved closes ----
const closeSql = 'SELECT c.*,d.trading_date,d.opened_at,d.opener_name,s.display_name closed_by,a.display_name approved_by FROM business_day_closes c JOIN business_days d ON d.id=c.day_id JOIN staff s ON s.id=c.actor_id LEFT JOIN staff a ON a.id=c.approver_id';
const seesCash = (actor: SessionView, row: Record<string, unknown>) => actor.capabilities.includes('reports.view') || String(row.actor_id) === actor.staff.id;
function summary(db: DatabaseSync, config: Config, actor: SessionView, row: Record<string, unknown>, open: Set<string>): CloseSummary {
  const items = db.prepare('SELECT kind,entity_id FROM business_day_close_items WHERE close_id=?').all(String(row.id)), expectedPaise = Number(row.expected_paise), countedPaise = Number(row.counted_paise);
  return { id: String(row.id), dayId: String(row.day_id), tradingDate: String(row.trading_date), closedAt: String(row.closed_at), closedBy: String(row.closed_by), approvedBy: row.approved_by ? String(row.approved_by) : null, carried: items.length, stillOpen: items.filter(item => open.has(`${item.kind}:${item.entity_id}`)).length, backup: closeCoverage(db, config, String(row.backup_run_id), String(row.closed_at)), cash: seesCash(actor, row) ? { expectedPaise, countedPaise, variancePaise: countedPaise - expectedPaise } : null };
}
const openKeys = (db: DatabaseSync) => new Set(outstanding(db).items.map(itemKey));
export function lastClose(db: DatabaseSync, config: Config, actor: SessionView): CloseSummary | null { const row = db.prepare(`${closeSql} ORDER BY c.ordinal DESC LIMIT 1`).get(); return row ? summary(db, config, actor, row, openKeys(db)) : null; }
export function readCloses(db: DatabaseSync, config: Config, token: string, before: number | undefined, ctx: AuthContext): CloseHistory {
  const actor = access(db, config, token, ctx), rows = db.prepare(`${closeSql} WHERE (? IS NULL OR c.ordinal<?) ORDER BY c.ordinal DESC LIMIT 21`).all(before ?? null, before ?? null), open = openKeys(db);
  return { closes: rows.slice(0, 20).map(row => summary(db, config, actor, row, open)), beforeOrdinal: rows.length > 20 ? Number(rows[19].ordinal) : null };
}
const history: Record<CloseItemKind, string> = {
  order: 'SELECT created_at,actor_id actor FROM order_revisions WHERE order_id=? ORDER BY version DESC', table: 'SELECT created_at,actor_id actor FROM table_session_revisions WHERE session_id=? ORDER BY version DESC',
  upi: 'SELECT created_at,actor_id actor FROM payment_events WHERE payment_id=? ORDER BY version DESC', refund: 'SELECT created_at,actor_id actor FROM refund_events WHERE refund_id=? ORDER BY version DESC',
  'refund-due': 'SELECT e.created_at,e.actor_id actor FROM refund_events e JOIN refunds r ON r.id=e.refund_id WHERE r.invoice_id=? ORDER BY e.ordinal DESC', 'payment-exception': 'SELECT created_at,actor_id actor FROM payment_exception_events WHERE exception_id=? ORDER BY version DESC',
  print: 'SELECT created_at,actor FROM print_revisions WHERE job_id=? ORDER BY version DESC',
};
export function readClose(db: DatabaseSync, config: Config, token: string, id: string, ctx: AuthContext): CloseRecord {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), id); const row = db.prepare(`${closeSql} WHERE c.id=?`).get(id);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Close record not found.'); if (!seesCash(actor, row)) throw new AppError('FORBIDDEN', 403, 'You can open only the closes you recorded.');
  const open = openKeys(db), change = (item: CloseItem) => { const last = db.prepare(`SELECT h.created_at,COALESCE(s.display_name,'Print service') by_name FROM (${history[item.kind]} LIMIT 1) h LEFT JOIN staff s ON s.id=h.actor`).get(item.id); return last ? { at: String(last.created_at), by: String(last.by_name) } : null; };
  return { ...summary(db, config, actor, row, open), openedAt: String(row.opened_at), openedBy: String(row.opener_name), snapshot: JSON.parse(String(row.payload_json)) as CloseSnapshot, items: savedItems(db, id).map(item => ({ ...item, open: open.has(itemKey(item)), lastChange: change(item) })) };
}

const resultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('movement'), movementId: z.string().uuid(), dayId: z.string().uuid() }).strict(),
  z.object({ kind: z.literal('close'), closeId: z.string().uuid(), dayId: z.string().uuid(), tradingDate: z.string(), variancePaise: z.number().int(), carried: z.number().int(), backupRunId: z.string().uuid() }).strict(),
]);
/** After a lost response: the committed result of this account's request, or null if it never committed. */
export function dayCloseOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): DayCloseResult | null {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), key);
  const row = db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id, key), result = row ? resultSchema.safeParse(JSON.parse(String(row.result_json))) : null;
  return result?.success ? result.data : null;
}
