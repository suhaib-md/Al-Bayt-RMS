import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import { readSession, type AuthContext } from './auth.js';
import { AppError } from './errors.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { tableSessionFactsSchema, type TableDefinition, type TableGridView, type TableSessionFacts, type TableState, type TableTile } from '../shared/table-contracts.js';

// A present assignment never becomes free merely because payment or food is complete.
function state(facts: TableSessionFacts): TableState {
  if (facts.financialState === 'unsettled') return 'awaiting-settlement';
  if (facts.financialState === 'settled' && facts.fulfilmentComplete && facts.clearanceRequired) return 'awaiting-clearance';
  return facts.billRequested ? 'bill-requested' : 'occupied';
}
export function projectTableTiles(definitions: TableDefinition[], rawFacts: unknown[], at: string): TableTile[] {
  const assignments = new Map<string, TableSessionFacts>();
  const known = new Set(definitions.map(table => table.id));
  for (const raw of rawFacts) {
    const parsed = tableSessionFactsSchema.safeParse(raw);
    if (!parsed.success || !known.has(parsed.data.tableId) || assignments.has(parsed.data.tableId)) throw new AppError('TABLE_STATE_INCONSISTENT', 503, 'Table status needs review. Reload or contact the owner.');
    assignments.set(parsed.data.tableId, parsed.data);
  }
  return definitions.filter(table => table.active || assignments.has(table.id)).map(table => {
    const facts = assignments.get(table.id); const elapsed = facts ? Date.parse(at) - Date.parse(facts.openedAt) : 0;
    return { ...table, state: facts ? state(facts) : 'free', session: facts ? { id: facts.sessionId, guests: facts.guests, openedAt: facts.openedAt, elapsedMinutes: elapsed < 0 ? null : Math.floor(elapsed / 60_000) } : null };
  });
}
export function readTableGrid(db: DatabaseSync, config: Config, token: string, context: AuthContext): TableGridView {
  const session = readSession(db, config, token, context, { allowLocked: false, touch: false });
  if (!session.capabilities.includes('tables.view')) throw new AppError('FORBIDDEN', 403, 'You do not have permission to view the table grid.');
  const at = context.now?.() ?? new Date().toISOString();
  const current = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at);
  const settings = current ? JSON.parse(String(current.payload_json)) as RestaurantSettings : null;
  const definitions = settings?.tables ?? [];
  const day = db.prepare("SELECT trading_date FROM business_days d JOIN active_business_day a ON a.day_id=d.id WHERE a.location_id='main'").get();
  // No sessions exist in this slice. P06.3 must supply committed assignment facts here.
  // No public mock status endpoint or seeded session/financial activity is introduced.
  return { settingsVersion: Number(db.prepare('SELECT COALESCE(MAX(version),0) version FROM settings_revisions').get()!.version), effectiveSettingsVersion: Number(current?.version ?? 0), origin: settings?.origin ?? 'unconfigured', serverTime: at, tradingDate: day ? String(day.trading_date) : null, tables: projectTableTiles(definitions, [], at), archivedCount: definitions.filter(table => !table.active).length, sessionWorkflowEnabled: false, evidence: 'configured' };
}
