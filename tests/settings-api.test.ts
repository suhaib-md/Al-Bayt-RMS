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
import { emptySettings, type SettingsRevision, type SettingsView } from '../src/shared/settings-contracts.js';
import type { SessionView } from '../src/shared/auth-contracts.js';
import type { Diagnostic } from '../src/server/diagnostics.js';

test('settings API protects every read/write, reports field errors and serialises competing revisions', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-settings-api-')); const databasePath = join(directory, 'settings.sqlite');
  const config = readConfig({ RMS_ENV: 'test', RMS_PORT: '14322', RMS_DATABASE_PATH: databasePath });
  const executor = createExecutor(config); const diagnostics: Diagnostic[] = [];
  const server = createServer(createApp(executor, config, entry => diagnostics.push(entry)));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const origin = 'http://127.0.0.1:14322'; const credential = 'TEST-Settings-API-42!';
  const request = (path: string, options: RequestInit = {}) => fetch(base + path, { ...options, headers: { Origin: origin, 'Content-Type': 'application/json', ...options.headers } });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => request(path, { method: 'POST', body: JSON.stringify(body), headers });
  try {
    assert.equal((await request('/api/v1/settings')).status, 401);
    assert.equal((await request('/api/v1/settings/history')).status, 401);
    const setup = await post('/api/v1/setup/owner', { loginId: 'test.settings-api', displayName: 'TEST Settings API Owner', credential, deviceLabel: 'TEST Settings API' });
    const owner = (await setup.json() as { data: SessionView }).data; const cookie = setup.headers.get('set-cookie')!.split(';')[0];
    const headers = { Cookie: cookie, 'X-CSRF-Token': owner.csrfToken };
    for (const role of ['operator', 'kitchen']) {
      await post('/api/v1/staff', { loginId: `test.settings-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, headers);
      const login = await post('/api/v1/auth/login', { loginId: `test.settings-${role}`, credential: '246810', deviceLabel: 'TEST limited device' });
      const staff = (await login.json() as { data: SessionView }).data; const staffCookie = login.headers.get('set-cookie')!.split(';')[0];
      for (const path of ['/api/v1/settings', '/api/v1/settings/history', '/api/v1/settings/revisions/unknown']) assert.equal((await request(path, { headers: { Cookie: staffCookie } })).status, 403);
      assert.equal((await post('/api/v1/settings', {}, { Cookie: staffCookie, 'X-CSRF-Token': staff.csrfToken, 'Idempotency-Key': randomUUID() })).status, 403);
    }
    const initial = (await request('/api/v1/settings', { headers }).then(response => response.json()) as { data: SettingsView }).data;
    assert.equal(initial.version, 0); assert.equal(initial.state, 'unconfigured'); assert.equal(initial.liveInvoicingEnabled, false);
    assert.equal((await request('/api/v1/settings', { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await post('/api/v1/settings', {}, { ...headers, Origin: 'http://attacker.invalid' })).status, 403);
    assert.equal((await post('/api/v1/settings', {}, { ...headers, 'X-CSRF-Token': 'wrong' })).status, 403);
    const reason = 'TEST configuration update';
    const grant = async () => (await post('/api/v1/approvals', { approverLoginId: owner.staff.loginId, approverCredential: credential, binding: { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason } }, headers).then(response => response.json()) as { data: { approvalToken: string } }).data.approvalToken;
    const body = { expectedVersion: 0, effectiveAt: null, reason, settings: emptySettings(), approvalToken: await grant() };
    const badFields = await post('/api/v1/settings', { ...body, settings: { ...body.settings, identity: { ...body.settings.identity, email: 'invalid-email' } } }, { ...headers, 'Idempotency-Key': randomUUID() });
    assert.equal(badFields.status, 422); assert.ok((await badFields.json() as { error: { fieldErrors: Record<string, string> } }).error.fieldErrors['settings.identity.email']);
    assert.equal((await post('/api/v1/settings', body, headers)).status, 422);
    assert.equal((await post('/api/v1/settings', { ...body, approvalToken: 'invalid' }, { ...headers, 'Idempotency-Key': randomUUID() })).status, 403);
    const keys = [randomUUID(), randomUUID()];
    const bodies = [body, { ...body, approvalToken: await grant() }];
    const race = await Promise.all(bodies.map((payload, index) => post('/api/v1/settings', payload, { ...headers, 'Idempotency-Key': keys[index] })));
    assert.deepEqual(race.map(response => response.status).sort(), [201,409]);
    const winner = race.findIndex(response => response.status === 201); const saved = (await race[winner].json() as { data: SettingsRevision }).data;
    const replay = await post('/api/v1/settings', bodies[winner], { ...headers, 'Idempotency-Key': keys[winner] }); assert.equal(replay.status, 201);
    assert.deepEqual((await replay.json() as { data: SettingsRevision }).data, saved);
    assert.equal((await post('/api/v1/settings', { ...bodies[winner], reason: 'TEST changed intent' }, { ...headers, 'Idempotency-Key': keys[winner] })).status, 409);
    const read = await request(`/api/v1/settings/revisions/${saved.id}`, { headers }); assert.equal(read.status, 200); assert.equal(read.headers.get('cache-control'), 'no-store');
    const history = await request('/api/v1/settings/history', { headers }); assert.equal((await history.json() as { data: { revisions: SettingsRevision[] } }).data.revisions.length, 1);
    assert.equal((await request('/api/v1/settings/history?beforeVersion=1e3', { headers })).status, 422);
    await post('/api/v1/auth/lock', {}, headers);
    assert.equal((await request('/api/v1/settings', { headers })).status, 423);
    assert.equal((await post('/api/v1/settings', bodies[winner], { ...headers, 'Idempotency-Key': keys[winner] })).status, 423);
    assert.equal(JSON.stringify(diagnostics).includes(credential), false);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await executor.close();
    const db = openDatabase(databasePath);
    try {
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM settings_revisions').get()?.n, 1);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM approval_grants WHERE consumed_at IS NOT NULL').get()?.n, 1);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='settings.updated'").get()?.n, 1);
    } finally { db.close(); rmSync(directory, { recursive: true }); }
  }
});
