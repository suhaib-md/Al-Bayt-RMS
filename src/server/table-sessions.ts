import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { readSession, validateCsrf, consumeApprovalInTransaction, type AuthContext } from './auth.js';
import { AppError } from './errors.js';
import { executeCommand, appendAudit, type CommandContext } from './db/commands.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { seatSchema, moveSchema, mergeSchema, releaseSchema, billRequestSchema, previewSchema, workSchema, type SessionRecord, type SessionDetail, type SessionPreview, type SessionMutationResult, type WorkSummary } from '../shared/session-contracts.js';
import type { TableSessionFacts } from '../shared/table-contracts.js';

const now = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
export const tableGridVersion = (db: DatabaseSync) => Number(db.prepare('SELECT COALESCE(MAX(seq),0) v FROM table_session_events').get()!.v);
const dayId = (db: DatabaseSync) => db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get()?.day_id as string | undefined;
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (!actor.capabilities.includes(write ? 'tables.manage' : 'tables.view')) throw new AppError('FORBIDDEN', 403, 'You do not have permission for table sessions.');
  if (write && config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production activation before changing table sessions.');
  if (write && actor.staff.role !== 'owner' && settings(db, now(ctx)).value?.limits.tableSessionWriter !== 'operator') throw new AppError('FORBIDDEN', 403, 'Only the owner can change sessions under the current table policy.');
  return actor;
}
function settings(db: DatabaseSync, at: string) {
  const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at);
  return { effective: Number(row?.version ?? 0), latest: Number(db.prepare('SELECT COALESCE(MAX(version),0) v FROM settings_revisions').get()!.v), value: row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null };
}
export function sessionRecord(db: DatabaseSync, id: string): SessionRecord {
  const row = db.prepare('SELECT payload_json FROM table_session_revisions WHERE session_id=? ORDER BY version DESC LIMIT 1').get(id);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Table session not found.');
  return JSON.parse(String(row.payload_json)) as SessionRecord;
}
function family(db: DatabaseSync, ids: string[]) {
  const rows = db.prepare('WITH RECURSIVE members(id) AS (SELECT value FROM json_each(?) UNION SELECT m.source_id FROM table_session_merges m JOIN members f ON m.target_id=f.id) SELECT id FROM members').all(JSON.stringify(ids));
  return new Set(rows.map(row => String(row.id)));
}
function safeSum(values: number[]) { const sum = values.reduce((total, value) => total + BigInt(value), 0n); if (sum > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError('WORK_LIMIT', 422, 'Linked work exceeds the supported review bounds.'); return Number(sum); }
export function sessionWork(db: DatabaseSync, ids: string[]): WorkSummary {
  const members = family(db, ids); const invoices = new Map<string, { id: string; number: string; balancePaise: number }>();
  const result: WorkSummary = { complete: true, evidence: 'empty', orders: [], invoices: [], unresolvedKitchen: 0, unbilledQuantity: 0, pendingPayments: 0, balancePaise: 0, refundPaise: 0 };
  const refunds: number[] = [], kitchen: number[] = [], unbilled: number[] = [], pending: number[] = [];
  const rows = db.prepare('SELECT l.*,w.payload_json FROM session_order_refs l LEFT JOIN session_work_revisions w ON w.order_id=l.order_id AND w.version=(SELECT MAX(v.version) FROM session_work_revisions v WHERE v.order_id=l.order_id) WHERE l.session_id IN (SELECT value FROM json_each(?)) ORDER BY l.order_id').all(JSON.stringify([...members]));
  for (const row of rows) {
    if (!members.has(String(row.session_id))) continue;
    const parsed = row.payload_json ? workSchema.safeParse(JSON.parse(String(row.payload_json))) : null;
    const work = parsed?.success ? parsed.data : null;
    result.orders.push({ id: String(row.order_id), reference: work?.reference ?? 'Verification pending', sessionId: String(row.session_id), verified: !!work });
    if (!work) { result.complete = false; continue; }
    result.evidence = work.evidence === 'simulation' || result.evidence === 'simulation' ? 'simulation' : 'authoritative';
    kitchen.push(work.unresolvedKitchen); unbilled.push(work.unbilledQuantity); pending.push(work.pendingPayments); refunds.push(work.refundPaise);
    for (const invoice of work.invoices) { const old = invoices.get(invoice.id); if (old && (old.number !== invoice.number || old.balancePaise !== invoice.balancePaise)) result.complete = false; else invoices.set(invoice.id, invoice); }
  }
  result.invoices = [...invoices.values()].sort((a, b) => a.id.localeCompare(b.id)); result.balancePaise = safeSum(result.invoices.map(i => i.balancePaise)); result.refundPaise = safeSum(refunds); result.unresolvedKitchen = safeSum(kitchen); result.unbilledQuantity = safeSum(unbilled); result.pendingPayments = safeSum(pending); return result;
}
function blockers(work: WorkSummary) { return [...(!work.complete ? ['Linked work verification is incomplete.'] : []), ...(work.unresolvedKitchen ? ['Kitchen work remains unresolved.'] : []), ...(work.unbilledQuantity ? ['Billable work remains unissued.'] : []), ...(work.balancePaise || work.pendingPayments || work.refundPaise ? ['Payments, balances or refund obligations remain unresolved.'] : [])]; }
function writeRevision(db: DatabaseSync, record: SessionRecord, command: CommandContext, action: string, reason: string) {
  const at = command.now!(); db.prepare('INSERT INTO table_session_revisions VALUES (?,?,?,?,?,?)').run(record.id, record.version, at, command.actorId, reason, JSON.stringify(record));
  db.prepare('INSERT INTO table_session_events(session_id,action,actor_id,created_at,payload_json) VALUES (?,?,?,?,?)').run(record.id, action, command.actorId, at, JSON.stringify(record));
}
function currentOpen(db: DatabaseSync, id: string, version: number) {
  const record = sessionRecord(db, id);
  if (record.status !== 'open' || record.version !== version) throw new AppError('VERSION_CONFLICT', 409, 'This session changed or ended. Reload and review.');
  if (record.dayId !== dayId(db)) throw new AppError('DAY_CONFLICT', 409, 'The active trading day changed. Reload and review.');
  return record;
}
function checkBase(db: DatabaseSync, payload: { expectedGridVersion: number; expectedSettingsVersion: number; expectedEffectiveSettingsVersion: number }, at: string) {
  const config = settings(db, at);
  if (tableGridVersion(db) !== payload.expectedGridVersion || config.latest !== payload.expectedSettingsVersion || config.effective !== payload.expectedEffectiveSettingsVersion) throw new AppError('VERSION_CONFLICT', 409, 'Tables or settings changed. Reload and review before confirming.');
  return config;
}
function chooseTables(db: DatabaseSync, config: ReturnType<typeof settings>, ids: string[], allowedSession?: string) {
  return ids.map(id => {
    const table = config.value?.tables.find(table => table.id === id && table.active);
    if (!table) throw new AppError('TABLE_UNAVAILABLE', 409, 'A selected table is not active. Reload and review.');
    const assignment = db.prepare('SELECT session_id FROM table_assignments WHERE table_id=?').get(id);
    if (assignment && assignment.session_id !== allowedSession) throw new AppError('TABLE_OCCUPIED', 409, 'Another session occupies a selected table. Reload and review.');
    return { ...table, settingsVersion: config.effective };
  });
}
function capacity(guests: number, tables: SessionRecord['tables']) {
  if (guests > 1000) throw new AppError('GUEST_LIMIT', 422, 'A grouped session supports up to 1000 guests.');
  if (guests > tables.reduce((sum, table) => sum + table.capacity, 0)) throw new AppError('CAPACITY_EXCEEDED', 422, 'Guest count exceeds the selected tables’ capacity.');
}
function assign(db: DatabaseSync, record: SessionRecord) {
  db.prepare('DELETE FROM table_assignments WHERE session_id=?').run(record.id);
  if (record.status === 'open') for (const table of record.tables) db.prepare('INSERT INTO table_assignments VALUES (?,?)').run(table.id, record.id);
}
function preview(db: DatabaseSync, raw: z.infer<typeof previewSchema>, at: string): SessionPreview {
  const config = checkBase(db, raw, at); const source = currentOpen(db, raw.sessionId, raw.expectedSessionVersion);
  const target = raw.action === 'merge' ? currentOpen(db, raw.targetSessionId, raw.expectedTargetVersion) : null;
  if (target && target.id === source.id) throw new AppError('INVALID_MERGE', 422, 'Choose a different session to merge.');
  if (target && target.dayId !== source.dayId) throw new AppError('DAY_CONFLICT', 409, 'Sessions from different trading days cannot be merged.');
  const resultingTables = raw.action === 'move' ? chooseTables(db, config, raw.tableIds, source.id) : target ? [...target.tables, ...source.tables] : source.tables;
  const resultingGuests = source.guests + (target?.guests ?? 0); if (raw.action !== 'release') capacity(resultingGuests, resultingTables);
  const work = sessionWork(db, target ? [source.id, target.id] : [source.id]);
  const result = { action: raw.action, source, target, resultingTables, resultingGuests, work, blockers: raw.action === 'release' ? blockers(work) : raw.action === 'merge' && !work.complete ? ['Linked work verification is incomplete.'] : [], exceptionAllowed: work.complete && config.value?.limits.tableReleaseException === 'owner' };
  const token = createHash('sha256').update(JSON.stringify({ result, settingsVersion: config.latest, effective: config.effective, grid: tableGridVersion(db) })).digest('hex');
  return { ...result, token };
}
export function previewSession(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext) { access(db, config, token, ctx, false, csrf); return preview(db, previewSchema.parse(raw), now(ctx)); }
export function mutateSession(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, operation: string, raw: unknown, ctx: AuthContext): SessionMutationResult {
  const actor = access(db, config, token, ctx, true, csrf); const at = now(ctx);
  const command: CommandContext = { actorId: actor.staff.id, requestKey: key, requestId: ctx.requestId, now: () => at, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  const schema = operation === 'seat' ? seatSchema : operation === 'move' ? moveSchema : operation === 'merge' ? mergeSchema : operation === 'release' ? releaseSchema : operation === 'bill-request' ? billRequestSchema : null;
  if (!schema) throw new AppError('NOT_FOUND', 404, 'Table session operation not found.');
  // Approval tokens are transport-only, outside the durable intent/result/fingerprint.
  const envelope = z.object({ payload: schema, approvalToken: z.string().max(128).nullable() }).strict().parse(raw);
  return executeCommand(db, command, `table-session.${operation}`, schema as z.ZodType<unknown>, envelope.payload, validated => {
    const payload = validated as z.infer<typeof seatSchema> & z.infer<typeof moveSchema> & z.infer<typeof mergeSchema> & z.infer<typeof releaseSchema>;
    const current = checkBase(db, payload, at); let record: SessionRecord; const reason = payload.reason ?? (operation === 'seat' ? `Seated ${payload.guests} guests.` : 'Guest requested the bill.');
    let approval: ReturnType<typeof consumeApprovalInTransaction> | undefined;
    if (operation === 'seat') {
      if (!dayId(db) || payload.dayId !== dayId(db)) throw new AppError('DAY_REQUIRED', 409, 'Open and review the active business day before seating guests.');
      const tables = chooseTables(db, current, payload.tableIds); capacity(payload.guests, tables);
      const staffId = payload.assignedStaffId ?? actor.staff.id; const staff = db.prepare("SELECT display_name FROM staff WHERE id=? AND active=1 AND role IN ('owner','operator')").get(staffId);
      if (!staff) throw new AppError('STAFF_UNAVAILABLE', 422, 'Choose an active owner or operator for staff attribution.');
      record = { id: ctx.id?.() ?? randomUUID(), dayId: payload.dayId, openedBy: actor.staff.id, openedByName: actor.staff.displayName, openedAt: at, origin: 'test', version: 1, status: 'open', guests: payload.guests, staffId, staffName: String(staff.display_name), tables, billRequested: false, mergedInto: null, clearance: current.value?.day.clearance === 'departure-confirmed' ? 'departure-confirmed' : 'staff-confirmed', policyPending: !current.value || current.value.day.clearance === 'pending' };
      db.prepare('INSERT INTO table_sessions VALUES (?,?,?,?,?)').run(record.id, record.dayId, actor.staff.id, at, 'test'); assign(db, record);
    } else {
      record = currentOpen(db, payload.sessionId, payload.expectedSessionVersion);
      if (operation === 'bill-request') { if (record.billRequested) throw new AppError('BILL_ALREADY_REQUESTED', 409, 'The bill is already requested.'); record = { ...record, version: record.version + 1, billRequested: true }; }
      else {
        const proposal = preview(db, { ...Object.fromEntries(Object.entries(payload).filter(([field]) => !['reason', 'previewToken', 'confirmed', 'departed', 'cleared', 'exception'].includes(field))), action: operation } as z.infer<typeof previewSchema>, at);
        if (proposal.token !== payload.previewToken) throw new AppError('PREVIEW_CONFLICT', 409, 'The preview changed. Reload and review before confirming.');
        if (operation === 'release') {
          if (!payload.departed || (record.clearance === 'staff-confirmed' && !payload.cleared)) throw new AppError('CLEARANCE_REQUIRED', 422, 'Confirm guest departure and required table clearance.');
          if (!proposal.work.complete) throw new AppError('WORK_UNVERIFIED', 409, 'Linked work verification is incomplete. It cannot be bypassed by an exception.');
          if (proposal.blockers.length) {
            if (!payload.exception || !proposal.exceptionAllowed || !envelope.approvalToken) throw new AppError('UNRESOLVED_WORK', 409, 'Resolve outstanding work or obtain an allowed fresh owner exception.');
            approval = consumeApprovalInTransaction(db, envelope.approvalToken, actor.staff.id, { action: 'table-session.release-exception', entityId: record.id, entityVersion: record.version + 1, reason, amountPaise: safeSum([proposal.work.balancePaise, proposal.work.refundPaise]) }, ctx);
          } else if (payload.exception) throw new AppError('INVALID_EXCEPTION', 422, 'No unresolved work needs an exception.');
          record = { ...record, version: record.version + 1, status: 'closed' }; assign(db, record);
        } else if (operation === 'move') { record = { ...record, version: record.version + 1, tables: proposal.resultingTables }; assign(db, record); }
        else {
          if (!proposal.work.complete) throw new AppError('WORK_UNVERIFIED', 409, 'Verify linked orders and invoice references before merging.');
          const source = { ...record, version: record.version + 1, status: 'merged' as const, mergedInto: proposal.target!.id }; assign(db, source); writeRevision(db, source, command, 'merged-source', reason);
          db.prepare('INSERT INTO table_session_merges VALUES (?,?)').run(source.id, proposal.target!.id);
          record = { ...proposal.target!, version: proposal.target!.version + 1, guests: proposal.resultingGuests, tables: proposal.resultingTables, billRequested: record.billRequested || proposal.target!.billRequested, clearance: record.clearance === 'staff-confirmed' || proposal.target!.clearance === 'staff-confirmed' ? 'staff-confirmed' : 'departure-confirmed', policyPending: record.policyPending || proposal.target!.policyPending }; assign(db, record);
        }
      }
    }
    writeRevision(db, record, command, operation, reason);
    appendAudit(db, command, { action: `table-session.${operation}`, entityId: record.id, reason, ...(approval ? { approverId: approval.approverId, approval: { approvalId: approval.approvalId, action: 'table-session.release-exception', entityVersion: record.version, amountPaise: safeSum([sessionWork(db, [record.id]).balancePaise, sessionWork(db, [record.id]).refundPaise]) } } : {}) });
    return { sessionId: record.id, sessionVersion: record.version, gridVersion: tableGridVersion(db), tableIds: record.status === 'open' ? record.tables.map(t => t.id) : [], status: record.status };
  });
}
export function sessionGridFacts(db: DatabaseSync): TableSessionFacts[] {
  const cache = new Map<string, WorkSummary>();
  return db.prepare('SELECT a.table_id,r.payload_json FROM table_assignments a JOIN table_session_revisions r ON r.session_id=a.session_id AND r.version=(SELECT MAX(v.version) FROM table_session_revisions v WHERE v.session_id=a.session_id)').all().map(row => {
    const record = JSON.parse(String(row.payload_json)) as SessionRecord;
    if (record.status !== 'open' || !record.tables.some(t => t.id === row.table_id)) throw new AppError('TABLE_STATE_INCONSISTENT', 503, 'Table assignments need review.');
    if (!cache.has(record.id)) cache.set(record.id, sessionWork(db, [record.id])); const work = cache.get(record.id)!;
    return { tableId: String(row.table_id), sessionId: record.id, version: record.version, guests: record.guests, openedAt: record.openedAt, billRequested: record.billRequested, financialState: !work.complete || work.balancePaise || work.pendingPayments || work.refundPaise ? 'unsettled' : work.unbilledQuantity ? 'unbilled' : work.orders.length ? 'settled' : 'unbilled', fulfilmentComplete: work.complete && work.orders.length > 0 && !work.unresolvedKitchen, clearanceRequired: record.clearance === 'staff-confirmed' };
  });
}
export function readSessionDetail(db: DatabaseSync, config: Config, token: string, id: string, before: number | undefined, ctx: AuthContext): SessionDetail & { beforeVersion: number | null } {
  access(db, config, token, ctx); z.string().uuid().parse(id); const record = sessionRecord(db, id);
  const rows = db.prepare('SELECT r.*,s.display_name FROM table_session_revisions r JOIN staff s ON s.id=r.actor_id WHERE session_id=? AND (? IS NULL OR version<?) ORDER BY version DESC LIMIT 51').all(id, before ?? null, before ?? null);
  return { session: record, work: sessionWork(db, [id]), revisions: rows.slice(0, 50).map(row => ({ version: Number(row.version), at: String(row.created_at), actor: String(row.display_name), reason: String(row.reason), snapshot: JSON.parse(String(row.payload_json)) as SessionRecord })), beforeVersion: rows.length > 50 ? Number(rows[49].version) : null };
}
export function sessionHistory(db: DatabaseSync, config: Config, token: string, before: number | undefined, ctx: AuthContext) {
  access(db, config, token, ctx); const rows = db.prepare('SELECT seq,session_id,action,created_at FROM table_session_events WHERE (? IS NULL OR seq<?) ORDER BY seq DESC LIMIT 21').all(before ?? null, before ?? null);
  return { entries: rows.slice(0, 20).map(row => ({ seq: Number(row.seq), sessionId: String(row.session_id), action: String(row.action), at: String(row.created_at) })), beforeSeq: rows.length > 20 ? Number(rows[19].seq) : null };
}
// Called only by future order/kitchen/financial commands inside their own atomic transaction.
function root(db: DatabaseSync, sessionId: string): SessionRecord { const seen = new Set<string>(); let record = sessionRecord(db, sessionId); while (record.mergedInto) { if (seen.has(record.id)) throw new AppError('TABLE_STATE_INCONSISTENT', 503, 'Session lineage needs review.'); seen.add(record.id); record = sessionRecord(db, record.mergedInto); } return record; }
export const currentSessionRoot = root;
export function linkSessionOrderInTransaction(db: DatabaseSync, sessionId: string, orderId: string, expectedVersion: number, command: CommandContext) {
  if (!db.isTransaction) throw new Error('Order/session linking requires a transaction.'); z.string().min(1).max(64).parse(orderId);
  const record = root(db, sessionId); if (record.status !== 'open' || record.version !== expectedVersion || record.dayId !== dayId(db)) throw new AppError('VERSION_CONFLICT', 409, 'The session or active day changed before order linking.');
  db.prepare('INSERT INTO session_order_refs VALUES (?,?)').run(orderId, sessionId); writeRevision(db, { ...record, version: record.version + 1 }, command, 'order-linked', `Order ${orderId} linked.`);
  appendAudit(db, command, { action: 'table-session.order-linked', entityId: record.id, reason: `Order ${orderId} linked.` });
}
export function recordSessionWorkInTransaction(db: DatabaseSync, config: Config, raw: unknown, expectedWorkVersion: number, command: CommandContext) {
  if (!db.isTransaction) throw new Error('Work snapshot requires a transaction.'); const work = workSchema.parse(raw);
  if (work.evidence === 'simulation' && config.environment === 'production') throw new AppError('TEST_CONFIGURATION_REJECTED', 403, 'Simulation cannot verify production work.');
  const link = db.prepare('SELECT session_id FROM session_order_refs WHERE order_id=?').get(work.orderId); if (!link) throw new AppError('NOT_FOUND', 404, 'Link the order to its session first.');
  const old = db.prepare('SELECT version,payload_json FROM session_work_revisions WHERE order_id=? ORDER BY version DESC LIMIT 1').get(work.orderId);
  if (Number(old?.version ?? 0) !== expectedWorkVersion) throw new AppError('VERSION_CONFLICT', 409, 'Linked work changed.');
  if (old) for (const invoice of (JSON.parse(String(old.payload_json)) as z.infer<typeof workSchema>).invoices) if (!work.invoices.some(next => next.id === invoice.id && next.number === invoice.number)) throw new AppError('INVOICE_IDENTITY_CONFLICT', 409, 'Original invoice identities must be retained.');
  db.prepare('INSERT INTO session_work_revisions VALUES (?,?,?,?)').run(work.orderId, expectedWorkVersion + 1, command.now!(), JSON.stringify(work)); const record = root(db, String(link.session_id)); writeRevision(db, { ...record, version: record.version + 1 }, command, 'work-recorded', `Work for ${work.reference} recorded.`);
  appendAudit(db, command, { action: 'table-session.work-recorded', entityId: record.id, reason: `Work for ${work.reference} recorded.` });
}
