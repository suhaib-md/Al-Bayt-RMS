import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import { openDatabase } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import { emptySettings } from '../src/shared/settings-contracts.js';
import type { SessionView } from '../src/shared/auth-contracts.js';
import type { TableGridView } from '../src/shared/table-contracts.js';
import type { SessionMutationResult } from '../src/shared/session-contracts.js';

test('two devices race seating and merge, durable replay/CSRF/role denial and only committed change hints', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-session-api-')); const databasePath = join(directory, 'test.sqlite'); const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: databasePath, RMS_PORT: '14325' });
  const executor = createExecutor(config); const hints: number[] = []; const unsubscribe = executor.onTablesChanged(version => hints.push(version)); const server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; const credential = 'TEST-Session-API-42!'; const origin = 'http://127.0.0.1:14325';
  const request = (path: string, body?: unknown, headers: Record<string, string> = {}) => fetch(base + path, { method: body === undefined ? 'GET' : 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }), headers: { Origin: origin, 'Content-Type': 'application/json', ...headers } });
  try {
    const setup = await request('/api/v1/setup/owner', { loginId: 'test.session-api', displayName: 'TEST Session API Owner', credential, deviceLabel: 'TEST owner' }); const owner = (await setup.json() as { data: SessionView }).data; const ownerHeaders = { Cookie: setup.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': owner.csrfToken };
    const staffHeaders: Record<string, Record<string, string>> = {};
    for (const role of ['operator', 'kitchen']) { await request('/api/v1/staff', { loginId: `test.session-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, ownerHeaders); const login = await request('/api/v1/auth/login', { loginId: `test.session-${role}`, credential: '246810', deviceLabel: `TEST ${role} device` }); const actor = (await login.json() as { data: SessionView }).data; staffHeaders[role] = { Cookie: login.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': actor.csrfToken }; }
    const settings = emptySettings(); settings.limits.tableSessionWriter = 'operator'; settings.tables = ['a', 'b', 'c', 'd'].map(id => ({ id, label: `TEST ${id}`, capacity: 4, zone: null, active: true })); const reason = 'TEST session API'; const grant = await request('/api/v1/approvals', { approverLoginId: owner.staff.loginId, approverCredential: credential, binding: { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason } }, ownerHeaders); const approvalToken = (await grant.json() as { data: { approvalToken: string } }).data.approvalToken;
    await request('/api/v1/settings', { expectedVersion: 0, effectiveAt: null, settings, reason, approvalToken }, { ...ownerHeaders, 'Idempotency-Key': randomUUID() });
    const day = await request('/api/v1/business-day', undefined, ownerHeaders).then(r => r.json()) as { data: { serverLocalDate: string } }; await request('/api/v1/business-day/open', { tradingDate: day.data.serverLocalDate, openingFloatPaise: 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, { ...ownerHeaders, 'Idempotency-Key': randomUUID() });
    const read = async () => (await request('/api/v1/tables', undefined, ownerHeaders).then(r => r.json()) as { data: TableGridView }).data;
    const body = (grid: TableGridView, ids: string[]) => ({ expectedGridVersion: grid.gridVersion, expectedSettingsVersion: grid.settingsVersion, expectedEffectiveSettingsVersion: grid.effectiveSettingsVersion, dayId: grid.dayId, tableIds: ids, guests: 2, assignedStaffId: null, confirmed: true });
    const grid = await read(); const payload = body(grid, ['a']); const keys = [randomUUID(), randomUUID()]; const actors = [ownerHeaders, staffHeaders.operator];
    const seat = (input: unknown, actor: Record<string, string>, key = randomUUID()) => request('/api/v1/tables/sessions/seat', { payload: input, approvalToken: null }, { ...actor, 'Idempotency-Key': key });
    assert.equal((await seat(payload, staffHeaders.kitchen)).status, 403); assert.equal((await seat(payload, { ...ownerHeaders, 'X-CSRF-Token': 'bad' })).status, 403); assert.equal((await seat(payload, { ...ownerHeaders, Origin: 'http://bad.invalid' })).status, 403); assert.equal((await seat({ ...payload, financialState: 'settled' }, ownerHeaders)).status, 422);
    const race = await Promise.all(actors.map((actor, index) => seat(payload, actor, keys[index]))); assert.deepEqual(race.map(r => r.status).sort(), [201, 409]); const winner = race.findIndex(r => r.status === 201); const saved = (await race[winner].json() as { data: SessionMutationResult }).data;
    assert.deepEqual((await seat(payload, actors[winner], keys[winner]).then(r => r.json()) as { data: SessionMutationResult }).data, saved); assert.equal(hints.length, 1); assert.equal((await seat({ ...payload, guests: 3 }, actors[winner], keys[winner])).status, 409);
    const second = await seat(body(await read(), ['b']), ownerHeaders); const other = (await second.json() as { data: SessionMutationResult }).data; const beforeMerge = await read();
    const common = { expectedGridVersion: beforeMerge.gridVersion, expectedSettingsVersion: beforeMerge.settingsVersion, expectedEffectiveSettingsVersion: beforeMerge.effectiveSettingsVersion, sessionId: saved.sessionId, expectedSessionVersion: 1, targetSessionId: other.sessionId, expectedTargetVersion: 1 };
    const preview = await request('/api/v1/tables/sessions/preview', { ...common, action: 'merge' }, ownerHeaders); const token = (await preview.json() as { data: { token: string } }).data.token;
    const mergeBody = { payload: { ...common, reason: 'TEST merge race', previewToken: token, confirmed: true }, approvalToken: null };
    const merges = await Promise.all(actors.map(actor => request('/api/v1/tables/sessions/merge', mergeBody, { ...actor, 'Idempotency-Key': randomUUID() }))); assert.deepEqual(merges.map(r => r.status).sort(), [201,409]); assert.equal(hints.length, 3);
    const details = await request(`/api/v1/tables/sessions/${saved.sessionId}`, undefined, ownerHeaders); assert.equal(details.headers.get('cache-control'), 'no-store'); assert.equal((await request('/api/v1/tables/sessions/history?beforeSeq=1e2', undefined, ownerHeaders)).status, 422);
    await request('/api/v1/auth/lock', {}, actors[winner]); assert.equal((await seat(payload, actors[winner], keys[winner])).status, 423);
  } finally { unsubscribe(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await executor.close(); const db = openDatabase(databasePath); try { assert.equal(db.prepare('SELECT COUNT(*) n FROM table_sessions').get()!.n, 2); assert.equal(db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 2); assert.equal(db.prepare('SELECT COUNT(*) n FROM table_session_merges').get()!.n, 1); } finally { db.close(); rmSync(directory, { recursive: true }); } }
});
