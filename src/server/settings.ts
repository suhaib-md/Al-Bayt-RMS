import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { AppError } from './errors.js';
import { readSession, validateCsrf, consumeApprovalInTransaction, type AuthContext } from './auth.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import type { Config } from './config.js';
import { saveSettingsSchema, type SaveSettingsInput, type SettingsHistory, type SettingsRevision, type SettingsView, type RestaurantSettings } from '../shared/settings-contracts.js';

const timestamp = (context: AuthContext) => context.now?.() ?? new Date().toISOString();
function owner(db: DatabaseSync, config: Config, token: string, context: AuthContext, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const session = readSession(db, config, token, context, { allowLocked: false, touch: true });
  if (!session.capabilities.includes('settings.manage')) throw new AppError('FORBIDDEN', 403, 'Only the owner can view or change restaurant settings.');
  return session;
}
function revision(row: Record<string, unknown> | undefined): SettingsRevision | null {
  return row ? { id: String(row.id), version: Number(row.version), effectiveAt: String(row.effective_at), createdAt: String(row.created_at), actorId: String(row.actor_id), approverId: String(row.approver_id), reason: String(row.reason), settings: JSON.parse(String(row.payload_json)) as RestaurantSettings } : null;
}
function pending(settings: RestaurantSettings | undefined): string[] {
  if (!settings) return ['Restaurant identity', 'Trading hours', 'Tables', 'Printing', 'Business day', 'Permission limits', 'Invoice series', 'Backup policy', 'Accountant-approved billing'];
  return [
    ...(!settings.identity.name || !settings.identity.address || !settings.identity.receiptText ? ['Restaurant identity'] : []),
    ...(settings.hours.length !== 7 ? ['Trading hours'] : []), ...(!settings.tables.some(table => table.active) ? ['Tables'] : []),
    ...(settings.printing.mode !== 'device-pending-verification' ? ['Printing'] : ['Printer hardware verification']),
    ...(settings.day.openingDateWindowDays == null || settings.day.cashMovementApprovalPaise == null || Object.values(settings.day).some(value => value === null || value === 'pending') ? ['Business day'] : []),
    ...(!settings.limits.businessDayOpener || !settings.limits.tableSessionWriter || !settings.limits.tableReleaseException || !settings.limits.orderWriter || !settings.limits.unsentCancellationApproval || !settings.limits.upiVerifier || !settings.limits.businessDayCloser || Object.values(settings.limits).some(value => value === null || value === 'pending') ? ['Permission limits'] : []),
    ...(!settings.invoicing ? ['Invoice series'] : []),
    ...(!settings.backup ? ['Backup policy'] : []),
    ...(settings.financial.status !== 'approved' ? ['Accountant-approved billing'] : []),
    ...(settings.origin === 'test' ? ['Replace test settings with confirmed client values'] : []),
  ];
}
function view(db: DatabaseSync, at: string): SettingsView {
  const latest = revision(db.prepare('SELECT * FROM settings_revisions ORDER BY version DESC LIMIT 1').get());
  const current = revision(db.prepare('SELECT * FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at));
  return { version: latest?.version ?? 0, state: current?.settings.origin ?? 'unconfigured', latest, current, pending: pending(current?.settings), liveInvoicingEnabled: false, serverTime: at };
}
export function readSettings(db: DatabaseSync, config: Config, token: string, context: AuthContext): SettingsView {
  owner(db, config, token, context); return view(db, timestamp(context));
}
export function settingsHistory(db: DatabaseSync, config: Config, token: string, before: unknown, context: AuthContext): SettingsHistory {
  owner(db, config, token, context);
  const cursor = before === undefined ? null : z.number().int().positive().safe().parse(before);
  const rows = db.prepare('SELECT * FROM settings_revisions WHERE (? IS NULL OR version<?) ORDER BY version DESC LIMIT 21').all(cursor, cursor);
  const revisions = rows.slice(0, 20).map(row => revision(row)!);
  return { revisions, beforeVersion: rows.length > 20 ? revisions.at(-1)!.version : null };
}
export function readSettingsRevision(db: DatabaseSync, config: Config, token: string, id: string, context: AuthContext): SettingsRevision {
  owner(db, config, token, context);
  const result = revision(db.prepare('SELECT * FROM settings_revisions WHERE id=?').get(id));
  if (!result) throw new AppError('NOT_FOUND', 404, 'Settings revision not found.');
  return result;
}
export function saveSettings(db: DatabaseSync, config: Config, token: string, csrf: string, requestKey: string, raw: unknown, context: AuthContext): SettingsRevision {
  const session = owner(db, config, token, context, csrf);
  const parsed = z.object({ ...saveSettingsSchema.shape, approvalToken: z.string().min(1).max(128) }).strict().safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[issue.path.join('.')] ??= issue.message;
    throw new AppError('INVALID_SETTINGS', 422, 'Check the highlighted settings.', false, undefined, fields);
  }
  const { approvalToken, ...input } = parsed.data;
  const at = timestamp(context);
  const command: CommandContext = { actorId: session.staff.id, requestKey, requestId: context.requestId, now: () => at, id: context.id, authorize: () => { owner(db, config, token, context); } };
  return executeCommand(db, command, 'settings.update', saveSettingsSchema, input, (payload: SaveSettingsInput) => {
    const latest = view(db, at).latest;
    if ((latest?.version ?? 0) !== payload.expectedVersion) throw new AppError('VERSION_CONFLICT', 409, 'Settings changed. Reload and review them before saving.');
    const submittedIds = new Set(payload.settings.tables.map(table => table.id));
    if (latest?.settings.tables.some(table => !submittedIds.has(table.id))) throw new AppError('INVALID_SETTINGS', 422, 'Saved tables must retain their identifiers. Archive unused tables instead of removing them.', false, undefined, { 'settings.tables': 'Keep saved table identifiers; archive unused tables.' });
    // Older-schema fixtures have no session table; deployed runtime validates the latest schema.
    if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='table_assignments'").get()) for (const table of payload.settings.tables) if (!table.active && db.prepare('SELECT 1 FROM table_assignments WHERE table_id=?').get(table.id)) throw new AppError('TABLE_OCCUPIED', 409, 'An occupied table cannot be archived. Release or transfer its session first.');
    const effectiveAt = payload.effectiveAt ?? at;
    if (payload.effectiveAt && (effectiveAt < at || new Date(effectiveAt).toISOString() !== effectiveAt)) throw new AppError('INVALID_EFFECTIVE_DATE', 422, 'Choose a valid future effective time or apply on save.');
    if (latest && effectiveAt < latest.effectiveAt) throw new AppError('INVALID_EFFECTIVE_DATE', 422, 'A later revision is already scheduled. Choose an effective time at or after it.');
    const localDate = new Date(Date.parse(at) + 330 * 60_000).toISOString().slice(0, 10);
    if (payload.settings.financial.approvedOn && payload.settings.financial.approvedOn > localDate) throw new AppError('INVALID_SETTINGS', 422, 'Accountant approval cannot be dated in the future.');
    if (config.environment === 'production' && payload.settings.origin === 'test') throw new AppError('TEST_CONFIGURATION_REJECTED', 422, 'Test settings cannot be saved in production.');
    const approval = consumeApprovalInTransaction(db, approvalToken, session.staff.id, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: payload.expectedVersion + 1, reason: payload.reason }, context);
    const saved: SettingsRevision = { id: context.id?.() ?? randomUUID(), version: payload.expectedVersion + 1, effectiveAt, createdAt: at, actorId: session.staff.id, approverId: approval.approverId, reason: payload.reason, settings: payload.settings };
    db.prepare('INSERT INTO settings_revisions VALUES (?,?,?,?,?,?,?,?,?)').run(saved.id, saved.version, saved.effectiveAt, saved.createdAt, saved.actorId, saved.approverId, saved.reason, JSON.stringify(saved.settings), 1);
    appendAudit(db, command, { action: 'settings.updated', entityId: saved.id, approverId: approval.approverId, reason: payload.reason, approval: { approvalId: approval.approvalId, action: 'settings.update', entityVersion: saved.version, amountPaise: null } });
    return saved;
  });
}
