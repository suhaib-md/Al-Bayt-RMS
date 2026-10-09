import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import { bootstrapOwner, grantApproval } from '../src/server/auth.js';
import { saveSettings, readSettingsRevision } from '../src/server/settings.js';
import { readTableGrid, projectTableTiles } from '../src/server/tables.js';
import { emptySettings, settingsSchema, type RestaurantSettings } from '../src/shared/settings-contracts.js';
import type { TableDefinition, TableSessionFacts } from '../src/shared/table-contracts.js';

const at = '2026-10-09T10:00:00.000Z'; const config = readConfig({ RMS_ENV: 'test' });
const definitions: TableDefinition[] = Array.from({ length: 6 }, (_, i) => ({ id: `test-table-${i}`, label: `TEST Table ${i + 1}`, capacity: i === 5 ? 100 : 4, zone: i % 2 ? 'TEST Patio' : null, active: true }));
function facts(index: number, update: Partial<TableSessionFacts> = {}): TableSessionFacts { return { tableId: definitions[index].id, sessionId: randomUUID(), guests: 2, openedAt: '2026-10-09T09:41:30.000Z', billRequested: false, financialState: 'unbilled', fulfilmentComplete: false, clearanceRequired: true, ...update }; }

test('table indicators derive only from assignments; prepayment/completion never imply release', () => {
  const rows = [...definitions, { id: 'test-archived', label: 'TEST Archived', capacity: 1, zone: null, active: false }];
  const input = [facts(1), facts(2, { billRequested: true }), facts(3, { financialState: 'unsettled', billRequested: true }), facts(4, { financialState: 'settled' }), facts(5, { financialState: 'settled', fulfilmentComplete: true })];
  const grid = projectTableTiles(rows, input, at);
  assert.deepEqual(grid.map(table => table.state), ['free', 'occupied', 'bill-requested', 'awaiting-settlement', 'occupied', 'awaiting-clearance']); assert.equal(grid[1].session!.elapsedMinutes, 18); assert.equal(grid[0].session, null);
  assert.equal(projectTableTiles(rows, [facts(5, { financialState: 'settled', fulfilmentComplete: true, clearanceRequired: false })], at)[5].state, 'occupied');
  const archived = facts(0, { tableId: 'test-archived' }); const visible = projectTableTiles(rows, [archived], at); assert.equal(visible.at(-1)!.active, false); assert.equal(visible.at(-1)!.state, 'occupied');
  for (const bad of [[input[0], input[0]], [{ ...input[0], tableId: 'unknown' }], [{ ...input[0], guests: 0 }], [{ ...input[0], financialState: 'paid-looking' }], [{ ...input[0], openedAt: 'not-a-time' }]]) assert.throws(() => projectTableTiles(rows, bad, at), /status needs review/);
  assert.equal(projectTableTiles(rows, [facts(1, { openedAt: '2026-10-09T10:01:00.000Z' })], at)[1].session!.elapsedMinutes, null);
});
test('approved table rename/reorder/archive retains IDs, snapshots, replay and settings across restart', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-tables-')); const path = join(directory, 'tables.sqlite'); const db = openDatabase(path); migrate(db, 'test');
  const credential = 'TEST-Table-Owner-42!'; const clock = { value: at }; const ctx = { requestId: randomUUID(), sourceHash: 'TEST-tables', now: () => clock.value };
  const owner = bootstrapOwner(db, config, { loginId: 'test.table-owner', displayName: 'TEST Table Owner', credential, deviceLabel: 'TEST tables' }, ctx);
  function save(settings: RestaurantSettings, expectedVersion: number, effectiveAt: string | null = null) {
    const reason = 'TEST table configuration'; const approval = grantApproval(db, config, owner, owner.staff.loginId, credential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: expectedVersion + 1, reason }, ctx);
    const input = { settings, expectedVersion, effectiveAt, reason, approvalToken: approval.approvalToken }; const key = randomUUID();
    return { input, key, run: () => saveSettings(db, config, owner.sessionToken, owner.csrfToken, key, input, ctx) };
  }
  let finalInput!: ReturnType<typeof save>; let finalVersion = 0;
  try {
    assert.equal(readTableGrid(db, config, owner.sessionToken, ctx).origin, 'unconfigured'); assert.deepEqual(readTableGrid(db, config, owner.sessionToken, ctx).tables, []);
    // A legacy seed is not a configured table and cannot infer a restaurant count.
    db.prepare('INSERT INTO restaurant_tables VALUES (?,?,?,?)').run('legacy', 'TEST Legacy', 4, 1); assert.equal(readTableGrid(db, config, owner.sessionToken, ctx).tables.length, 0);
    const settings = emptySettings(); settings.tables = structuredClone(definitions); settings.identity.name = 'TEST private identity'; const first = save(settings, 0).run();
    const snapshot = projectTableTiles(first.settings.tables, [facts(1)], at); const next = structuredClone(settings); next.tables.reverse(); next.tables.find(table => table.id === 'test-table-1')!.label = 'TEST Renamed'; next.tables[0].capacity = 8; next.tables[1].active = false;
    const missing = structuredClone(next); missing.tables.pop(); assert.throws(() => save(missing, 1).run(), /Archive unused tables/);
    const changedId = structuredClone(next); changedId.tables[0].id = 'new-identity'; assert.throws(() => save(changedId, 1).run(), /retain their identifiers/);
    for (const capacity of [0, 101, 1.5]) { const bad = structuredClone(next); bad.tables[0].capacity = capacity; assert.equal(settingsSchema.safeParse(bad).success, false); }
    finalInput = save(next, 1, '2026-10-09T10:01:00.000Z'); finalVersion = finalInput.run().version;
    let grid = readTableGrid(db, config, owner.sessionToken, ctx); assert.equal(grid.effectiveSettingsVersion, 1); assert.equal(grid.settingsVersion, 2); assert.equal(grid.tables[1].label, 'TEST Table 2');
    clock.value = '2026-10-09T10:01:00.000Z'; grid = readTableGrid(db, config, owner.sessionToken, ctx); assert.equal(grid.archivedCount, 1); assert.equal(grid.tables[0].id, 'test-table-5'); assert.equal(grid.tables.find(table => table.id === 'test-table-1')!.label, 'TEST Renamed');
    assert.equal(snapshot[1].label, 'TEST Table 2'); assert.equal(snapshot[1].session!.guests, 2); assert.deepEqual(readSettingsRevision(db, config, owner.sessionToken, first.id, ctx).settings.tables, definitions);
    assert.equal(JSON.stringify(grid).includes('TEST private identity'), false); assert.equal(grid.sessionWorkflowEnabled, false);
    const seen = db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(owner.sessionId)!.last_seen_at; clock.value = '2026-10-09T10:02:00.000Z'; readTableGrid(db, config, owner.sessionToken, ctx); assert.equal(db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(owner.sessionId)!.last_seen_at, seen);
  } finally { db.close(); }
  const reopened = openDatabase(path); try {
    migrate(reopened, 'test'); assert.equal(readTableGrid(reopened, config, owner.sessionToken, ctx).effectiveSettingsVersion, finalVersion);
    assert.equal(saveSettings(reopened, config, owner.sessionToken, owner.csrfToken, finalInput.key, finalInput.input, ctx).version, finalVersion);
    assert.equal(reopened.prepare('SELECT COUNT(*) n FROM settings_revisions').get()!.n, 2); assert.equal(reopened.prepare('SELECT label FROM restaurant_tables').get()!.label, 'TEST Legacy');
  } finally { reopened.close(); rmSync(directory, { recursive: true }); }
});
