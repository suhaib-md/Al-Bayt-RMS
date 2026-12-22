import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import { readSession, validateCsrf, type AuthContext } from './auth.js';
import { AppError } from './errors.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { carriedWork, lastClose, mayClose } from './day-close.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { cutoffDueAt, kolkataDate, shiftDate, openBusinessDaySchema, type BusinessDay, type BusinessDayView, type OpeningPolicy } from '../shared/business-day-contracts.js';

const timestamp = (context: AuthContext) => context.now?.() ?? new Date().toISOString();
function configuration(db: DatabaseSync, at: string) {
  const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at);
  const settings = row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null;
  const policy: OpeningPolicy = {
    opener: settings?.limits.businessDayOpener === 'operator' ? 'operator' : 'owner',
    openingDateWindowDays: settings?.day.openingDateWindowDays ?? 1,
    cutoffReminder: settings?.day.cutoffReminder ?? null,
    settingsOrigin: settings?.origin ?? 'unconfigured',
    pending: [
      ...(!settings?.limits.businessDayOpener || settings.limits.businessDayOpener === 'pending' ? ['Opening permission: owner only during development'] : []),
      ...(settings?.day.openingDateWindowDays == null ? ['Trading date window: today or yesterday during development'] : []),
      ...(settings?.day.cutoffReminder == null ? ['Cutoff reminder: not configured'] : []),
    ],
  };
  return { policy, suggestedFloatPaise: settings?.day.openingFloatPaise ?? null, effectiveSettingsVersion: Number(row?.version ?? 0), settingsVersion: Number(db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM settings_revisions').get()!.version) };
}
const currentSettings = (db: DatabaseSync, at: string) => { const row = db.prepare('SELECT payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at); return row ? JSON.parse(String(row.payload_json)) as RestaurantSettings : null; };
/** Never before the date last closed. The same date is allowed again: a day closed by mistake is followed by another, not reopened. */
function earliestDate(db: DatabaseSync, at: string, policy: OpeningPolicy) {
  const window = shiftDate(kolkataDate(at), -policy.openingDateWindowDays), closed = db.prepare('SELECT d.trading_date FROM business_day_closes c JOIN business_days d ON d.id=c.day_id ORDER BY c.ordinal DESC LIMIT 1').get()?.trading_date;
  return closed && String(closed) > window ? String(closed) : window;
}
function staff(db: DatabaseSync, config: Config, token: string, context: AuthContext, write = false, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const session = readSession(db, config, token, context, { allowLocked: false, touch: write });
  if (!session.capabilities.includes(write ? 'business-day.open' : 'business-day.view')) throw new AppError('FORBIDDEN', 403, 'You do not have permission to view or open a business day.');
  if (write) {
    if (config.environment === 'production') throw new AppError('ACTIVATION_REQUIRED', 403, 'Complete production setup and go-live approval before opening a business day.');
    if (session.staff.role !== 'owner' && configuration(db, timestamp(context)).policy.opener !== 'operator') throw new AppError('FORBIDDEN', 403, 'Only the owner can open a day under the current opening policy.');
  }
  return session;
}
function active(db: DatabaseSync): BusinessDay | null {
  const row = db.prepare("SELECT d.* FROM business_days d JOIN active_business_day a ON a.day_id=d.id WHERE a.location_id='main'").get();
  return row ? { id: String(row.id), version: Number(row.version), locationId: 'main', tradingDate: String(row.trading_date), openingFloatPaise: Number(row.opening_float_paise), openedBy: String(row.opened_by), openerName: String(row.opener_name), openedAt: String(row.opened_at), settingsVersion: row.settings_version === null ? null : Number(row.settings_version), origin: 'test', policy: JSON.parse(String(row.policy_json)) as OpeningPolicy } : null;
}
export function readBusinessDay(db: DatabaseSync, config: Config, token: string, context: AuthContext): BusinessDayView {
  const session = staff(db, config, token, context);
  const at = timestamp(context); const current = active(db); const settings = configuration(db, at);
  const restriction = config.environment === 'production' ? 'Complete production setup and go-live approval before opening a business day.' : session.staff.role !== 'owner' && settings.policy.opener !== 'operator' ? 'Only the owner can open a day under the current opening policy.' : null;
  const closeRestriction = config.environment === 'production' ? 'Complete production setup and go-live approval before closing a business day.' : !mayClose(session, currentSettings(db, at)) ? 'Only the owner can close the day under the current policy.' : null;
  const reminderDueAt = current ? cutoffDueAt(current) : null;
  return { ...settings, version: Number(db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM business_days').get()!.version), active: current, canOpen: !current && restriction === null, openingRestriction: restriction, serverLocalDate: kolkataDate(at), earliestTradingDate: earliestDate(db, at, settings.policy), canClose: !!current && closeRestriction === null, closeRestriction, lastClose: lastClose(db, config, session), carried: carriedWork(db), serverTime: at, reminderDueAt, reminderDue: reminderDueAt !== null && at >= reminderDueAt };
}
export function openBusinessDay(db: DatabaseSync, config: Config, token: string, csrf: string, requestKey: string, raw: unknown, context: AuthContext): BusinessDay {
  const session = staff(db, config, token, context, true, csrf);
  const parsed = openBusinessDaySchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {}; for (const issue of parsed.error.issues) fields[issue.path.join('.')] ??= issue.message;
    throw new AppError('INVALID_OPENING', 422, 'Check the trading date, counted cash and confirmation.', false, undefined, fields);
  }
  const at = timestamp(context);
  const command: CommandContext = { actorId: session.staff.id, requestId: context.requestId, requestKey, now: () => at, id: context.id, authorize: () => { staff(db, config, token, context, true); } };
  return executeCommand(db, command, 'business-day.open', openBusinessDaySchema, parsed.data, payload => {
    if (active(db)) throw new AppError('DAY_ALREADY_OPEN', 409, 'A business day is already open. Reload to view it.');
    const version = Number(db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM business_days').get()!.version);
    const settings = configuration(db, at);
    if (session.staff.role !== 'owner' && settings.policy.opener !== 'operator') throw new AppError('FORBIDDEN', 403, 'Only the owner can open a day under the current opening policy.');
    if (version !== payload.expectedVersion || settings.settingsVersion !== payload.expectedSettingsVersion || settings.effectiveSettingsVersion !== payload.expectedEffectiveSettingsVersion) throw new AppError('VERSION_CONFLICT', 409, 'The day or opening settings changed. Reload and review before opening.');
    const date = kolkataDate(at);
    if (payload.tradingDate > date || payload.tradingDate < earliestDate(db, at, settings.policy)) throw new AppError('INVALID_TRADING_DATE', 422, 'Choose a trading date within the current opening date window.', false, undefined, { tradingDate: 'Review the allowed dates shown for this opening.' });
    const saved: BusinessDay = { id: context.id?.() ?? randomUUID(), version: version + 1, locationId: 'main', tradingDate: payload.tradingDate, openingFloatPaise: payload.openingFloatPaise, openedBy: session.staff.id, openerName: session.staff.displayName, openedAt: at, settingsVersion: settings.effectiveSettingsVersion || null, origin: 'test', policy: settings.policy };
    db.prepare('INSERT INTO business_days VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(saved.id, saved.version, saved.locationId, saved.tradingDate, saved.openingFloatPaise, saved.openedBy, saved.openerName, saved.openedAt, saved.settingsVersion, saved.origin, JSON.stringify(saved.policy));
    db.prepare('INSERT INTO active_business_day VALUES (?,?)').run(saved.locationId, saved.id);
    appendAudit(db, command, { action: 'business-day.opened', entityId: saved.id, reason: `Explicit trading date ${saved.tradingDate}; counted opening float ${saved.openingFloatPaise} paise.` });
    return saved;
  });
}
