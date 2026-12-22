import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import type { AuthContext } from './auth.js';
import { readSession, validateCsrf, consumeApprovalInTransaction } from './auth.js';
import { activeDay, continuesToday } from './day-scope.js';
import { AppError } from './errors.js';
import { executeCommand, appendAudit, type CommandContext } from './db/commands.js';
import { snapshotSelection, snapshotOrderCharges } from './catalogue.js';
import { currentSessionRoot, linkSessionOrderInTransaction, recordSessionWorkInTransaction } from './table-sessions.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { createOrderSchema, saveOrderSchema, orderStateSchema, cancelLinesCoreSchema, cancelOrderCoreSchema, cancelLinesSchema, cancelOrderSchema, orderDependenciesSchema, type OrderRecord, type OrderDetail, type OrderAddition, type OrderDependencies, type OrderResult, type OrderList, type CancellationPreview, type OrderMeta, type AcceptedOrderCharge, type OrderDisposition } from '../shared/order-contracts.js';
import { formatPaise } from '../shared/money.js';

type State = { status: OrderRecord['status']; meta: OrderMeta; lines: { id: string; quantity: number; note: string }[]; charges: AcceptedOrderCharge[] };
const at = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
const blankDependencies = (): OrderDependencies => ({ verified: true, evidence: 'authoritative', lineFacts: [], unresolvedKitchen: 0, pendingPayments: 0, refundPaise: 0, orderChargesAllocated: false, kots: [], invoices: [], payments: [], refunds: [], adjustments: [] });
export const orderCursor = (db: DatabaseSync) => Number(db.prepare('SELECT COALESCE(MAX(seq),0) seq FROM order_events').get()!.seq);
function settings(db: DatabaseSync, time: string) { const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(time); return { version: Number(row?.version ?? 0), value: row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null }; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (!actor.capabilities.includes('orders.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have permission for orders.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before saving orders.');
  if (write && actor.staff.role !== 'owner' && settings(db, at(ctx)).value?.limits.orderWriter !== 'operator') throw new AppError('FORBIDDEN', 403, 'Only the owner can change orders under the current policy.');
  return actor;
}
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const parsed = schema.safeParse(raw); if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Correct the submitted order fields.', false, undefined, Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.'), issue.message]))); return parsed.data; }
function integerSum(values: number[]) { const value = values.reduce((sum, n) => sum + BigInt(n), 0n); if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError('ORDER_LIMIT', 422, 'The order exceeds the supported amount bounds.'); return Number(value); }
const unit = (line: OrderRecord['lines'][number]) => integerSum([line.snapshot.unitPricePaise, ...line.snapshot.modifiers.map(m => m.pricePaise), ...line.snapshot.charges.map(c => c.pricePaise)]);
export function provisionalSubtotal(order: Pick<OrderRecord, 'lines' | 'charges' | 'status'>) {
  if (order.status === 'cancelled') return 0;
  const sum = order.lines.reduce((total, line) => total + BigInt(unit(line)) * BigInt(line.quantity), 0n) + order.charges.reduce((total, charge) => total + BigInt(charge.pricePaise), 0n);
  if (sum > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError('ORDER_LIMIT', 422, 'The provisional subtotal exceeds the supported amount bounds.'); return Number(sum);
}
function stored(db: DatabaseSync, id: string) {
  const header = db.prepare('SELECT o.*,d.trading_date FROM orders o JOIN business_days d ON d.id=o.day_id WHERE o.id=?').get(id);
  const revision = db.prepare('SELECT version,created_at,payload_json FROM order_revisions WHERE order_id=? ORDER BY version DESC LIMIT 1').get(id);
  if (!header || !revision) throw new AppError('NOT_FOUND', 404, 'Order not found.');
  return { header, revision, state: JSON.parse(String(revision.payload_json)) as State };
}
export const orderDependencies = (db: DatabaseSync, id: string) => dependencies(db, id);
/** Billed quantities per order line or charge:<id>, less what a credit note returned to the order. Items credited for good stay billed. */
export const allocatedQuantities = (db: DatabaseSync, orderId: string) => new Map(db.prepare("SELECT line_ref,SUM(quantity)-COALESCE((SELECT SUM(l.quantity) FROM credit_lines l WHERE l.order_id=a.order_id AND l.line_ref=a.line_ref AND l.next='release'),0) n FROM invoice_allocations a WHERE order_id=? GROUP BY line_ref").all(orderId).map(row => [String(row.line_ref), Number(row.n)] as const).filter(([, n]) => n > 0));
/** Order charges that are on an issued invoice and were not returned to the order by a credit note. */
export const invoicedChargeIds = (db: DatabaseSync, orderId: string) => new Set([...allocatedQuantities(db, orderId).keys()].filter(ref => ref.startsWith('charge:')).map(ref => ref.slice(7)));
function dependencies(db: DatabaseSync, id: string) { const row = db.prepare('SELECT version,payload_json FROM order_dependency_revisions WHERE order_id=? ORDER BY version DESC LIMIT 1').get(id); return { version: Number(row?.version ?? 0), work: row ? orderDependenciesSchema.parse(JSON.parse(String(row.payload_json))) : blankDependencies() }; }
export function orderRecord(db: DatabaseSync, id: string): OrderRecord {
  const { header: h, revision: r, state } = stored(db, id); const work = dependencies(db, id).work;
  const lines = db.prepare('SELECT * FROM order_lines WHERE order_id=? ORDER BY position').all(id).map(row => { const current = state.lines.find(line => line.id === row.id); if (!current) throw new AppError('ORDER_INCONSISTENT', 503, 'Order history needs review.'); const fact = work.lineFacts.find(line => line.lineId === row.id); return { id: String(row.id), intentId: String(row.intent_id), snapshot: JSON.parse(String(row.snapshot_json)) as OrderRecord['lines'][number]['snapshot'], quantity: current.quantity, note: current.note, sentQuantity: fact?.sentQuantity ?? 0, allocatedQuantity: fact?.allocatedQuantity ?? 0 }; });
  const result: OrderRecord = { id, reference: String(h.reference), dayId: String(h.day_id), tradingDate: String(h.trading_date), sessionId: h.session_id ? String(h.session_id) : null, kind: h.kind as OrderRecord['kind'], source: h.source as OrderRecord['source'], sourceReference: h.source_reference ? String(h.source_reference) : null, createdAt: String(h.created_at), openedBy: String(h.actor_id), openedByName: String(h.actor_name), origin: 'test', version: Number(r.version), updatedAt: String(r.created_at), status: state.status, meta: state.meta, lines, charges: state.charges, provisionalPaise: 0 };
  result.provisionalPaise = provisionalSubtotal(result); return result;
}
/** An earlier day's order is worked on again only if it was carried over, its party is still seated, or a credit note reopened it today. */
export function orderWorksToday(db: DatabaseSync, order: Pick<OrderRecord, 'id' | 'dayId' | 'sessionId'>) {
  const today = activeDay(db); if (!today) return false;
  if (continuesToday(db, 'order', order.id, order.dayId) || db.prepare('SELECT 1 FROM credit_notes WHERE order_id=? AND day_id=?').get(order.id, today)) return true;
  const root = order.sessionId ? currentSessionRoot(db, order.sessionId) : null; return root?.status === 'open' && continuesToday(db, 'table', root.id, root.dayId);
}
function baseCheck(db: DatabaseSync, raw: { expectedSettingsVersion: number; expectedSessionId: string | null; expectedSessionVersion: number | null }, time: string, order?: OrderRecord, dayId?: string) {
  const config = settings(db, time); if (raw.expectedSettingsVersion !== config.version) throw new AppError('CONFIGURATION_CHANGED', 409, 'Restaurant settings changed. Reload and review the order.');
  const today = activeDay(db);
  if (!today || (order ? !orderWorksToday(db, order) : today !== dayId)) throw new AppError('DAY_CONFLICT', 409, 'Review the active business day before saving this order.');
  const root = order?.sessionId ? currentSessionRoot(db, order.sessionId) : raw.expectedSessionId ? currentSessionRoot(db, raw.expectedSessionId) : null;
  if ((root?.id ?? null) !== raw.expectedSessionId || (root?.version ?? null) !== raw.expectedSessionVersion || (root && !order && !continuesToday(db, 'table', root.id, root.dayId))) throw new AppError('SESSION_CONFLICT', 409, 'The table session changed. Reload and review its current assignments.');
  return { ...config, root };
}
function current(db: DatabaseSync, id: string, expected: number) { const record = orderRecord(db, id); if (record.version !== expected || record.status === 'cancelled') throw new AppError('VERSION_CONFLICT', 409, 'The saved order changed or ended. Review current and attempted changes before retrying.'); return record; }
function addLines(db: DatabaseSync, order: OrderRecord, additions: OrderAddition[], command: CommandContext, config: Config) {
  if (order.lines.length + additions.length > 100 || new Set(additions.map(line => line.intentId)).size !== additions.length) throw new AppError('ORDER_LIMIT', 422, 'Use unique additions and at most 100 lines per order.');
  for (const addition of additions) {
    if (order.lines.some(line => line.intentId === addition.intentId)) throw new AppError('DUPLICATE_ADDITION', 409, 'This addition is already saved. Check the current order.');
    const snapshot = snapshotSelection(db, config, addition.selection, command.now!());
    if (snapshot.charges.some(charge => charge.scope !== 'item')) throw new AppError('INVALID_SELECTION', 422, 'Select order charges once in the order summary.');
    const json = JSON.stringify(snapshot); if (Buffer.byteLength(json) > 64000) throw new AppError('ORDER_LIMIT', 422, 'This item selection is too large to save. Review the extras.');
    const id = randomUUID(); db.prepare('INSERT INTO order_lines VALUES (?,?,?,?,?,?,?)').run(id, order.id, addition.intentId, order.lines.length, json, command.now!(), command.actorId);
    order.lines.push({ id, intentId: addition.intentId, snapshot, quantity: snapshot.quantity, note: snapshot.note, sentQuantity: 0, allocatedQuantity: 0 });
  }
}
function addCharges(db: DatabaseSync, config: Config, order: OrderRecord, ids: string[], catalogueVersion: number, settingsVersion: number, time: string) {
  if (ids.some(id => order.charges.some(charge => charge.id === id))) throw new AppError('DUPLICATE_CHARGE', 422, 'Each order charge is accepted only once.');
  const additions = snapshotOrderCharges(db, config, ids, catalogueVersion, settingsVersion, time); if (order.charges.length + additions.length > 100) throw new AppError('ORDER_LIMIT', 422, 'At most 100 order charges are supported.'); order.charges.push(...additions);
}
function sessionFacts(db: DatabaseSync, config: Config, order: OrderRecord, command: CommandContext) {
  if (!order.sessionId) return;
  const work = dependencies(db, order.id).work;
  const quantities = order.lines.map(line => Math.max(0, line.quantity - line.allocatedQuantity));
  const unsent = order.lines.map(line => Math.max(0, line.quantity - line.sentQuantity));
  const previous = db.prepare('SELECT COALESCE(MAX(version),0) v FROM session_work_revisions WHERE order_id=?').get(order.id);
  // Charges added after an earlier invoice remain unbilled until a later invoice carries them.
  const invoiced = work.orderChargesAllocated ? invoicedChargeIds(db, order.id) : new Set<string>(), unbilledCharges = order.status !== 'cancelled' ? order.charges.filter(charge => !invoiced.has(charge.id)).length : 0;
  recordSessionWorkInTransaction(db, config, { orderId: order.id, reference: order.reference, unresolvedKitchen: integerSum([work.unresolvedKitchen, ...unsent]), unbilledQuantity: integerSum([...quantities, unbilledCharges]), pendingPayments: work.pendingPayments, refundPaise: work.refundPaise, invoices: work.invoices, evidence: work.evidence }, Number(previous!.v), command);
  // Unknown producer coverage stays visibly unverified; never record a guessed successful session snapshot.
  if (!work.verified) throw new AppError('WORK_UNVERIFIED', 409, 'Linked work verification is incomplete. Review its authoritative producer before changing this order.');
}
function revision(db: DatabaseSync, config: Config, order: OrderRecord, command: CommandContext, action: string, reason: string) {
  order.provisionalPaise = provisionalSubtotal(order);
  if (Buffer.byteLength(JSON.stringify(order)) > 1_000_000) throw new AppError('ORDER_LIMIT', 422, 'The order is too large to save. Use a separate order.');
  const state: State = { status: order.status, meta: order.meta, lines: order.lines.map(line => ({ id: line.id, quantity: line.quantity, note: line.note })), charges: order.charges };
  db.prepare('INSERT INTO order_revisions VALUES (?,?,?,?,?,?,?)').run(order.id, order.version, command.now!(), command.actorId, action, reason, JSON.stringify(state));
  db.prepare('INSERT INTO order_events(order_id,version,created_at) VALUES (?,?,?)').run(order.id, order.version, command.now!());
  sessionFacts(db, config, order, command); return { orderId: order.id, reference: order.reference, version: order.version };
}
/** What cancelling the whole order would leave behind, from actual kitchen, invoice, payment and refund records. */
function orderDisposition(db: DatabaseSync, order: OrderRecord, work: OrderDependencies): OrderDisposition {
  const money = db.prepare("SELECT (SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.order_id=? AND (SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1)='confirmed')-(SELECT COALESCE(SUM(r.amount_paise),0) FROM refunds r JOIN refund_events e ON e.refund_id=r.id AND e.state='completed' WHERE r.order_id=?) received").get(order.id, order.id)!;
  return { sentUnits: order.lines.reduce((sum, line) => sum + line.sentQuantity, 0), billedUnits: order.lines.reduce((sum, line) => sum + line.allocatedQuantity, 0), balancePaise: integerSum(work.invoices.map(invoice => invoice.balancePaise)), receivedPaise: Number(money.received), refundPaise: work.refundPaise, pendingPayments: work.pendingPayments };
}
function cancellation(db: DatabaseSync, operation: 'cancel' | 'cancel-lines', payload: z.infer<typeof cancelOrderCoreSchema> | z.infer<typeof cancelLinesCoreSchema>, time: string): CancellationPreview {
  const order = current(db, payload.orderId, payload.expectedVersion); const config = baseCheck(db, payload, time, order), work = dependencies(db, order.id).work;
  const changes = 'changes' in payload ? payload.changes : order.lines.filter(line => line.quantity).map(line => ({ lineId: line.id, quantity: line.quantity }));
  if (new Set(changes.map(change => change.lineId)).size !== changes.length) throw new AppError('INVALID_REQUEST', 422, 'Choose each line once.');
  const checked = changes.map(change => { const line = order.lines.find(line => line.id === change.lineId); if (!line || change.quantity > line.quantity) throw new AppError('INVALID_REQUEST', 422, 'Cancel only a remaining quantity from this order.'); return { ...change, name: `${line.snapshot.item.name} / ${line.snapshot.variant.name}`, line }; });
  const blockers = [...(!work.verified ? ['Linked work verification is incomplete.'] : []), ...(checked.some(change => change.line.quantity - change.quantity < change.line.sentQuantity) ? ['Sent quantities require a kitchen amendment.'] : []), ...(checked.some(change => change.line.quantity - change.quantity < change.line.allocatedQuantity) ? ['Invoiced quantities require a financial correction.'] : [])];
  const disposition = operation === 'cancel' ? orderDisposition(db, order, work) : null;
  // Finished tickets, credits and refunds stay linked and do not block; anything still open does.
  if (disposition) {
    if (disposition.balancePaise) blockers.push(`INR ${formatPaise(disposition.balancePaise)} is still charged on issued invoices. Credit them first.`);
    if (disposition.pendingPayments) blockers.push('A UPI payment is waiting to be verified. Confirm it or mark it not received first.');
    if (disposition.refundPaise) blockers.push(`INR ${formatPaise(disposition.refundPaise)} is still owed back to the customer. Complete the refund first.`);
    else if (disposition.receivedPaise > 0) blockers.push(`INR ${formatPaise(disposition.receivedPaise)} was received for this order. Credit the invoice and refund it first.`);
    if (blockers.length || work.unresolvedKitchen || work.orderChargesAllocated) blockers.push('Resolve linked kitchen and financial records through their correction workflow before cancelling the whole order.');
  }
  const provisionalPaise = integerSum(checked.map(change => { const value = BigInt(unit(change.line)) * BigInt(change.quantity); if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError('ORDER_LIMIT', 422, 'Cancellation exceeds the amount bounds.'); return Number(value); }).concat(operation === 'cancel' ? order.charges.map(charge => charge.pricePaise) : []));
  const token = createHash('sha256').update(JSON.stringify({ operation, payload, policy: config.value?.limits.unsentCancellationApproval ?? 'pending', dependencyVersion: dependencies(db, order.id).version, changes: checked.map(({ line, ...change }) => ({ ...change, snapshot: line.snapshot })), provisionalPaise })).digest('hex');
  return { token, binding: { action: `order.${operation}`, entityId: `${order.id}:${token}`, entityVersion: order.version + 1, reason: payload.reason, amountPaise: provisionalPaise }, requiresApproval: config.value?.limits.unsentCancellationApproval !== 'none', blockers, provisionalPaise, disposition, changes: checked.map(({ line: _line, ...change }) => change) };
}
export function previewOrderCancellation(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext) { access(db, config, token, ctx, false, csrf); const envelope = parse(z.object({ operation: z.enum(['cancel', 'cancel-lines']), payload: z.unknown() }).strict(), raw); const payload = parse(envelope.operation === 'cancel' ? cancelOrderCoreSchema : cancelLinesCoreSchema as z.ZodType<z.infer<typeof cancelOrderCoreSchema>>, envelope.payload); return cancellation(db, envelope.operation, payload, at(ctx)); }
export function mutateOrder(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, operation: string, raw: unknown, ctx: AuthContext): OrderResult {
  const actor = access(db, config, token, ctx, true, csrf), time = at(ctx);
  const schema = operation === 'create' ? createOrderSchema : operation === 'save' ? saveOrderSchema : ['hold', 'resume'].includes(operation) ? orderStateSchema : operation === 'cancel-lines' ? cancelLinesSchema : operation === 'cancel' ? cancelOrderSchema : null;
  if (!schema) throw new AppError('NOT_FOUND', 404, 'Order operation not found.');
  const envelope = parse(z.object({ payload: z.unknown(), approvalToken: z.string().max(128).nullable() }).strict(), raw); const payload = parse(schema as z.ZodType<unknown>, envelope.payload);
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => time, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  return executeCommand(db, command, `order.${operation}`, schema as z.ZodType<unknown>, payload, rawPayload => {
    let order: OrderRecord; let reason = 'Order saved.'; let approval: ReturnType<typeof consumeApprovalInTransaction> | undefined; let approvalAmount: number | undefined;
    if (operation === 'create') {
      const p = rawPayload as z.infer<typeof createOrderSchema>; const context = baseCheck(db, p, time, undefined, p.dayId);
      if ((p.kind === 'dine-in') !== !!context.root || (context.root && context.root.status !== 'open')) throw new AppError('SESSION_REQUIRED', 409, 'Dine-in needs an active seated session; takeaway has no table session.');
      const day = db.prepare('SELECT trading_date,version FROM business_days WHERE id=?').get(p.dayId)!;
      const sequence = Number(db.prepare('SELECT COALESCE(MAX(day_sequence),0)+1 seq FROM orders WHERE day_id=?').get(p.dayId)!.seq); if (sequence > 999999) throw new AppError('ORDER_LIMIT', 422, 'The day order reference limit is reached.');
      const id = randomUUID(), reference = `TEST-ORD-${String(day.trading_date).replaceAll('-', '')}-${day.version}-${String(sequence).padStart(6, '0')}`;
      order = { id, reference, dayId: p.dayId, tradingDate: String(day.trading_date), sessionId: context.root?.id ?? null, kind: p.kind, source: p.source, sourceReference: p.sourceReference, createdAt: time, openedBy: actor.staff.id, openedByName: actor.staff.displayName, origin: 'test', version: 1, updatedAt: time, status: p.hold ? 'held' : 'open', meta: p.meta, lines: [], charges: [], provisionalPaise: 0 };
      db.prepare('INSERT INTO orders(id,reference,day_id,day_sequence,session_id,kind,source,source_reference,created_at,actor_id,actor_name,origin) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(id, reference, p.dayId, sequence, order.sessionId, p.kind, p.source, p.sourceReference, time, actor.staff.id, actor.staff.displayName, 'test');
      if (context.root) linkSessionOrderInTransaction(db, context.root.id, id, context.root.version, command);
      addLines(db, order, p.additions, command, config); addCharges(db, config, order, p.orderChargeIds, p.expectedCatalogueVersion, p.expectedSettingsVersion, time); reason = p.hold ? 'Order saved and held without dispatch.' : 'Order created without dispatch.';
    } else {
      const p = rawPayload as z.infer<typeof saveOrderSchema> & z.infer<typeof cancelLinesSchema>;
      order = current(db, p.orderId, p.expectedVersion); const context = baseCheck(db, p, time, order);
      if (context.root?.status !== 'open' && context.root && !['cancel', 'cancel-lines'].includes(operation)) throw new AppError('SESSION_ENDED', 409, 'This table session ended. Resolve its existing work; new edits require an active session.');
      order = { ...order, version: order.version + 1, updatedAt: time };
      if (operation === 'save') {
        if (order.status === 'held' && !p.hold) throw new AppError('RESUME_REQUIRED', 409, 'Resume the saved held order before reopening it.');
        if (new Set(p.noteChanges.map(change => change.lineId)).size !== p.noteChanges.length) throw new AppError('INVALID_REQUEST', 422, 'Choose each preparation note once.');
        for (const change of p.noteChanges) { const line = order.lines.find(line => line.id === change.lineId); if (!line) throw new AppError('INVALID_REQUEST', 422, 'Choose a line from this order.'); if (line.sentQuantity) throw new AppError('KITCHEN_AMENDMENT_REQUIRED', 409, 'Sent preparation notes require a kitchen amendment.'); line.note = change.note; }
        order.meta = p.meta; order.status = p.hold ? 'held' : 'open'; addLines(db, order, p.additions, command, config);
        // An order charge is billed with items; once every item is invoiced it could never be billed on its own.
        if (p.orderChargeIds.length && order.lines.every(line => line.quantity <= line.allocatedQuantity)) throw new AppError('CHARGE_NEEDS_ITEMS', 409, 'This order has no items left to bill. Add the charge together with new items, or use a new order.');
        addCharges(db, config, order, p.orderChargeIds, p.expectedCatalogueVersion, p.expectedSettingsVersion, time); reason = p.reason;
      } else if (operation === 'hold' || operation === 'resume') { if (order.status !== (operation === 'hold' ? 'open' : 'held')) throw new AppError('INVALID_TRANSITION', 409, 'Review the saved order state before this action.'); order.status = operation === 'hold' ? 'held' : 'open'; reason = operation === 'hold' ? 'Order held without dispatch.' : 'Saved order resumed without dispatch.'; }
      else {
        const { previewToken, ...core } = p; const reviewed = cancellation(db, operation as 'cancel' | 'cancel-lines', core, time);
        if (reviewed.token !== previewToken) throw new AppError('PREVIEW_CONFLICT', 409, 'The cancellation preview changed. Reload and review.');
        if (reviewed.blockers.length) throw new AppError('CANCELLATION_BLOCKED', 409, reviewed.blockers.join(' '));
        if (reviewed.requiresApproval) { if (!envelope.approvalToken) throw new AppError('APPROVAL_REQUIRED', 403, 'Fresh owner approval is required for this cancellation.'); approval = consumeApprovalInTransaction(db, envelope.approvalToken, actor.staff.id, reviewed.binding, ctx); approvalAmount = reviewed.provisionalPaise; }
        for (const change of reviewed.changes) order.lines.find(line => line.id === change.lineId)!.quantity -= change.quantity;
        if (operation === 'cancel') order.status = 'cancelled'; reason = p.reason;
      }
    }
    const result = revision(db, config, order, command, operation, reason);
    appendAudit(db, command, { action: `order.${operation}`, entityId: order.id, reason, ...(approval ? { approverId: approval.approverId, approval: { approvalId: approval.approvalId, action: `order.${operation}`, entityVersion: order.version, amountPaise: approvalAmount! } } : {}) });
    return result;
  });
}
export function readOrder(db: DatabaseSync, config: Config, token: string, id: string, before: number | undefined, ctx: AuthContext): OrderDetail {
  access(db, config, token, ctx); parse(z.string().uuid(), id); const order = orderRecord(db, id), work = dependencies(db, id), current = settings(db, at(ctx));
  const rows = db.prepare("SELECT r.*,s.display_name,ap.display_name approver,a.details_json approval_json FROM order_revisions r JOIN staff s ON s.id=r.actor_id LEFT JOIN audit_events a ON a.entity_id=r.order_id AND a.action='order.'||r.action AND json_extract(a.details_json,'$.approval.entityVersion')=r.version LEFT JOIN staff ap ON ap.id=a.approver_id WHERE order_id=? AND (? IS NULL OR version<?) ORDER BY version DESC LIMIT 21").all(id, before ?? null, before ?? null);
  return { order, session: order.sessionId ? currentSessionRoot(db, order.sessionId) : null, dependencies: work.work, dependencyVersion: work.version, maxLineQuantity: current.value?.orders?.maxLineQuantity ?? 99, settingsVersion: current.version, revisions: rows.slice(0, 20).map(row => { const approval = row.approval_json ? JSON.parse(String(row.approval_json)).approval as { action: string; amountPaise: number | null } : null; return { version: Number(row.version), at: String(row.created_at), actor: String(row.display_name), action: String(row.action), reason: String(row.reason), lines: (JSON.parse(String(row.payload_json)) as State).lines, approval: approval ? { approver: String(row.approver), action: approval.action, amountPaise: approval.amountPaise } : null }; }), beforeVersion: rows.length > 20 ? Number(rows[19].version) : null, financialWorkflowAvailable: false, kitchenWorkflowAvailable: config.environment!=='production' && work.work.verified && work.work.evidence==='authoritative' };
}
export function listOrders(db: DatabaseSync, config: Config, token: string, filter: string, before: number | undefined, ctx: AuthContext): OrderList {
  access(db, config, token, ctx); parse(z.enum(['active', 'held', 'history']), filter);
  const rows = db.prepare("SELECT o.ordinal,o.id,o.reference,o.kind,o.source,r.version,r.created_at,r.payload_json FROM orders o JOIN order_revisions r ON r.order_id=o.id AND r.version=(SELECT MAX(v.version) FROM order_revisions v WHERE v.order_id=o.id) WHERE (? IS NULL OR o.ordinal<?) AND (?='history' OR (?='held' AND json_extract(r.payload_json,'$.status')='held') OR (?='active' AND json_extract(r.payload_json,'$.status') IN ('open','held'))) ORDER BY o.ordinal DESC LIMIT 51").all(before ?? null, before ?? null, filter, filter, filter);
  return { orders: rows.slice(0, 50).map(row => { const state = JSON.parse(String(row.payload_json)) as State; return { id: String(row.id), reference: String(row.reference), kind: row.kind as OrderRecord['kind'], source: row.source as OrderRecord['source'], status: state.status, version: Number(row.version), updatedAt: String(row.created_at), units: state.lines.reduce((sum, line) => sum + line.quantity, 0) }; }), beforeOrdinal: rows.length > 50 ? Number(rows[49].ordinal) : null, cursor: orderCursor(db) };
}
/** Future kitchen/ledger commands must derive facts from authoritative records and call inside that same transaction. */
export function recordOrderDependenciesInTransaction(db: DatabaseSync, config: Config, orderId: string, expectedOrderVersion: number, expectedDependencyVersion: number, raw: unknown, command: CommandContext, label: { action: string; reason: string; credited?: boolean } = { action: 'dependency-recorded', reason: 'Authoritative linked work recorded.' }) {
  if (!db.isTransaction) throw new Error('Order dependency updates require a transaction.');
  const order = current(db, orderId, expectedOrderVersion), old = dependencies(db, orderId); const work = parse(orderDependenciesSchema, raw);
  if (old.version !== expectedDependencyVersion) throw new AppError('VERSION_CONFLICT', 409, 'Order dependencies changed.');
  if (!work.verified) throw new AppError('WORK_UNVERIFIED', 422, 'Unknown dependencies cannot be recorded as authoritative progress.');
  if (work.evidence === 'simulation' && config.environment === 'production') throw new AppError('TEST_CONFIGURATION_REJECTED', 403, 'Simulation cannot verify production work.');
  if (new Set(work.lineFacts.map(fact => fact.lineId)).size !== work.lineFacts.length || work.lineFacts.some(fact => { const line = order.lines.find(line => line.id === fact.lineId); return !line || fact.sentQuantity > line.quantity || fact.allocatedQuantity > line.quantity; })) throw new AppError('INVALID_WORK', 422, 'Linked quantities must fit accepted remaining lines.');
  // Billed quantities go down only to what the issued invoices and credit notes themselves add up to.
  const allocated = label.credited ? allocatedQuantities(db, orderId) : null;
  if (allocated && (work.lineFacts.some(fact => fact.allocatedQuantity !== (allocated.get(fact.lineId) ?? 0)) || work.orderChargesAllocated !== invoicedChargeIds(db, orderId).size > 0)) throw new AppError('INVALID_WORK', 422, 'Billed quantities must match the invoices and credit notes.');
  if (old.work.lineFacts.some(previous => { const next = work.lineFacts.find(next => next.lineId === previous.lineId); return (next?.sentQuantity ?? 0) < previous.sentQuantity || (!allocated && (next?.allocatedQuantity ?? 0) < previous.allocatedQuantity); }) || (!allocated && old.work.orderChargesAllocated && !work.orderChargesAllocated)) throw new AppError('CORRECTION_REQUIRED', 409, 'Sent or allocated quantities require the later explicit amendment/correction workflow.');
  if (work.unresolvedKitchen > work.lineFacts.reduce((sum, fact) => sum + fact.sentQuantity, 0)) throw new AppError('INVALID_WORK', 422, 'Unresolved kitchen quantities must fit linked sent quantities.');
  for (const key of ['kots', 'payments', 'refunds', 'adjustments'] as const) if (new Set(work[key]).size !== work[key].length || old.work[key].some(id => !work[key].includes(id))) throw new AppError('LINK_IDENTITY_CONFLICT', 409, 'Original linked record identities must be retained.');
  if (new Set(work.invoices.map(invoice => invoice.id)).size !== work.invoices.length || old.work.invoices.some(invoice => !work.invoices.some(next => next.id === invoice.id && next.number === invoice.number))) throw new AppError('LINK_IDENTITY_CONFLICT', 409, 'Original invoice identities must be retained.');
  for (const line of order.lines) { const fact = work.lineFacts.find(fact => fact.lineId === line.id); line.sentQuantity = fact?.sentQuantity ?? 0; line.allocatedQuantity = fact?.allocatedQuantity ?? 0; }
  db.prepare('INSERT INTO order_dependency_revisions VALUES (?,?,?,?)').run(orderId, old.version + 1, command.now!(), JSON.stringify(work));
  const result = revision(db, config, { ...order, version: order.version + 1, updatedAt: command.now!() }, command, label.action, label.reason);
  appendAudit(db, command, { action: 'order.dependency-recorded', entityId: orderId, reason: label.reason });
  return result;
}

export function orderOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): OrderResult | null {
  const actor = access(db, config, token, ctx); parse(z.string().uuid(), key);
  const row = db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id, key);
  if (!row) return null;
  const result = z.object({ orderId: z.string().uuid(), reference: z.string(), version: z.number().int().positive() }).strict().safeParse(JSON.parse(String(row.result_json)));
  return result.success && db.prepare('SELECT 1 FROM orders WHERE id=?').get(result.data.orderId) ? result.data : null;
}

/** Only a newly inserted immutable kitchen document can change sent counts or reduce a sent line. */
export function synchronizeKitchenOrderInTransaction(db: DatabaseSync, config: Config, documentId: string, expectedVersion: number, command: CommandContext) {
  if (!db.isTransaction) throw new Error('Kitchen updates require a transaction.');
  const row=db.prepare('SELECT order_id,payload_json FROM kitchen_documents WHERE id=?').get(documentId);
  if (!row?.order_id) throw new Error('An authoritative kitchen document is required.');
  const order=current(db,String(row.order_id),expectedVersion), previous=dependencies(db,order.id);
  if (!previous.work.verified || previous.work.evidence!=='authoritative' || previous.work.kots.includes(documentId)) throw new AppError('KITCHEN_COVERAGE',409,'Review authoritative kitchen coverage before changing this order.');
  const documents=db.prepare("SELECT payload_json FROM kitchen_documents WHERE order_id=? AND kind IN ('dispatch','amendment') ORDER BY ordinal").all(order.id).map(r=>JSON.parse(String(r.payload_json)) as import('../shared/kitchen-contracts.js').KitchenDocument);
  if (previous.work.kots.some(id=>!documents.some(d=>d.id===id))) throw new AppError('KITCHEN_COVERAGE',409,'Existing kitchen links must be verified by their producer.');
  const added=JSON.parse(String(row.payload_json)) as import('../shared/kitchen-contracts.js').KitchenDocument;
  if (added.kind==='amendment') for (const change of added.items) { const line=order.lines.find(l=>l.id===change.lineId)!; line.quantity-=change.quantity; line.note=change.note; }
  const facts=order.lines.map(line=>{ const sent=documents.reduce((sum,d)=>sum+d.items.filter(i=>i.lineId===line.id).reduce((n,i)=>n+(d.kind==='dispatch'?i.quantity:-i.quantity),0),0); if (sent<0 || sent>line.quantity || line.quantity<line.allocatedQuantity) throw new AppError('KITCHEN_QUANTITY_CONFLICT',409,'Kitchen quantities conflict with accepted or invoiced lines.'); line.sentQuantity=sent; return {lineId:line.id,sentQuantity:sent,allocatedQuantity:line.allocatedQuantity}; });
  const work={...previous.work,kots:documents.map(d=>d.id),lineFacts:facts,unresolvedKitchen:integerSum(facts.map(f=>f.sentQuantity))};
  db.prepare('INSERT INTO order_dependency_revisions VALUES (?,?,?,?)').run(order.id,previous.version+1,command.now!(),JSON.stringify(work));
  return revision(db,config,{...order,version:order.version+1,updatedAt:command.now!()},command,'kitchen-'+added.kind,added.reason);
}
