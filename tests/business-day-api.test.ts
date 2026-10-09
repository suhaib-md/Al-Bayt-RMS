import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app.js';
import { createExecutor } from '../src/server/db/executor.js';
import { openDatabase } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import { emptySettings } from '../src/shared/settings-contracts.js';
import type { SessionView } from '../src/shared/auth-contracts.js';
import type { BusinessDay, BusinessDayView } from '../src/shared/business-day-contracts.js';
import type { Diagnostic } from '../src/server/diagnostics.js';

test('day API authorizes reads/replay, protects cash, rejects CSRF and serializes two simultaneous openings', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-day-api-')); const databasePath = join(directory, 'day.sqlite');
  const config = readConfig({ RMS_ENV: 'test', RMS_PORT: '14323', RMS_DATABASE_PATH: databasePath }); const executor = createExecutor(config); const diagnostics: Diagnostic[] = [];
  const server = createServer(createApp(executor, config, entry => diagnostics.push(entry))); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; const origin = 'http://127.0.0.1:14323'; const credential = 'TEST-Day-API-42!';
  const request = (path: string, options: RequestInit = {}) => fetch(base + path, { ...options, headers: { Origin: origin, 'Content-Type': 'application/json', ...options.headers } });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => request(path, { method: 'POST', body: JSON.stringify(body), headers });
  try {
    assert.equal((await request('/api/v1/business-day')).status, 401);
    const setup = await post('/api/v1/setup/owner', { loginId: 'test.day-api', displayName: 'TEST Day API Owner', credential, deviceLabel: 'TEST Day API' });
    const owner = (await setup.json() as { data: SessionView }).data; const headers = { Cookie: setup.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': owner.csrfToken };
    const accounts: Record<string, Record<string, string>> = {};
    for (const role of ['operator', 'kitchen']) {
      await post('/api/v1/staff', { loginId: `test.day-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, headers);
      const response = await post('/api/v1/auth/login', { loginId: `test.day-${role}`, credential: '246810', deviceLabel: 'TEST day limited' }); const session = (await response.json() as { data: SessionView }).data;
      accounts[role] = { Cookie: response.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': session.csrfToken };
    }
    const initial = (await request('/api/v1/business-day', { headers }).then(r => r.json()) as { data: BusinessDayView }).data;
    const input = { tradingDate: initial.serverLocalDate, openingFloatPaise: 123029, confirmed: true, expectedVersion: 0, expectedSettingsVersion: 0, expectedEffectiveSettingsVersion: 0 };
    assert.equal((await request('/api/v1/business-day', { headers: accounts.kitchen })).status, 403);
    assert.equal((await post('/api/v1/business-day/open', input, { ...accounts.kitchen, 'Idempotency-Key': randomUUID() })).status, 403);
    assert.equal((await post('/api/v1/business-day/open', input, { ...accounts.operator, 'Idempotency-Key': randomUUID() })).status, 403);
    assert.equal((await request('/api/v1/business-day', { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await post('/api/v1/business-day/open', input, { ...headers, Origin: 'http://attacker.invalid', 'Idempotency-Key': randomUUID() })).status, 403);
    assert.equal((await post('/api/v1/business-day/open', input, { ...headers, 'X-CSRF-Token': 'bad', 'Idempotency-Key': randomUUID() })).status, 403);
    assert.equal((await post('/api/v1/business-day/open', input, headers)).status, 422);
    const invalid = await post('/api/v1/business-day/open', { ...input, openingFloatPaise: 1.1 }, { ...headers, 'Idempotency-Key': randomUUID() }); assert.equal(invalid.status, 422); assert.ok((await invalid.json() as { error: { fieldErrors: Record<string, string> } }).error.fieldErrors.openingFloatPaise);
    const settings = emptySettings(); settings.limits.businessDayOpener = 'operator'; settings.day.openingDateWindowDays = 0; settings.day.cutoffReminder = '04:00'; const reason = 'TEST day opening policy';
    const approval = await post('/api/v1/approvals', { approverLoginId: owner.staff.loginId, approverCredential: credential, binding: { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason } }, headers);
    const approvalToken = (await approval.json() as { data: { approvalToken: string } }).data.approvalToken;
    assert.equal((await post('/api/v1/settings', { expectedVersion: 0, effectiveAt: null, reason, settings, approvalToken }, { ...headers, 'Idempotency-Key': randomUUID() })).status, 201);
    const updated = { ...input, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1 }; const keys = [randomUUID(), randomUUID()]; const actors = [headers, accounts.operator];
    const race = await Promise.all(actors.map((actor, i) => post('/api/v1/business-day/open', updated, { ...actor, 'Idempotency-Key': keys[i] })));
    assert.deepEqual(race.map(r => r.status).sort(), [201,409]); const winner = race.findIndex(r => r.status === 201); const saved = (await race[winner].json() as { data: BusinessDay }).data;
    const replayHeaders = { ...actors[winner], 'Idempotency-Key': keys[winner] };
    assert.deepEqual((await post('/api/v1/business-day/open', updated, replayHeaders).then(r => r.json()) as { data: BusinessDay }).data, saved);
    assert.equal((await post('/api/v1/business-day/open', { ...updated, openingFloatPaise: 999 }, replayHeaders)).status, 409);
    const state = await request('/api/v1/business-day', { headers }); assert.equal(state.headers.get('cache-control'), 'no-store'); assert.equal((await state.json() as { data: BusinessDayView }).data.active!.openingFloatPaise, 123029);
    await post('/api/v1/auth/lock', {}, actors[winner]); assert.equal((await request('/api/v1/business-day', { headers: actors[winner] })).status, 423); assert.equal((await post('/api/v1/business-day/open', updated, replayHeaders)).status, 423);
    assert.equal(JSON.stringify(diagnostics).includes(credential), false); assert.equal(JSON.stringify(diagnostics).includes(approvalToken), false);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await executor.close();
    const db = openDatabase(databasePath); try {
      assert.equal(db.prepare('SELECT COUNT(*) n FROM business_days').get()!.n, 1); assert.equal(db.prepare('SELECT COUNT(*) n FROM active_business_day').get()!.n, 1); assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='business-day.opened'").get()!.n, 1);
    } finally { db.close(); rmSync(directory, { recursive: true }); }
  }
});
