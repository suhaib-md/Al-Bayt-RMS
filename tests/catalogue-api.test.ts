import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { readConfig } from '../src/server/config.js';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import type { SessionView } from '../src/shared/auth-contracts.js';
import { sampleCatalogue } from '../src/shared/catalogue-contracts.js';

test('catalogue HTTP boundary enforces roles, CSRF, atomic import races, field errors, replay and locked sessions', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-catalogue-api-')); const config = readConfig({ RMS_ENV: 'test', RMS_PORT: '14324', RMS_DATABASE_PATH: join(dir, 'catalogue.sqlite') }); const db = createExecutor(config);
  const server = createServer(createApp(db, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; const credential = 'TEST-Catalogue-HTTP-42!';
  const request = (path: string, options: RequestInit = {}) => fetch(base + '/api/v1' + path, { ...options, headers: { Origin: 'http://127.0.0.1:14324', 'Content-Type': 'application/json', ...options.headers } });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => request(path, { method: 'POST', body: JSON.stringify(body), headers });
  try {
    assert.equal((await request('/catalogue')).status, 401);
    const setup = await post('/setup/owner', { loginId: 'test.catalogue-http', displayName: 'TEST Catalogue Owner', credential, deviceLabel: 'TEST HTTP' }); const owner = (await setup.json() as { data: SessionView }).data;
    const headers = { Cookie: setup.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': owner.csrfToken };
    for (const role of ['operator', 'kitchen']) {
      await post('/staff', { loginId: `test.catalogue-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, headers);
      const login = await post('/auth/login', { loginId: `test.catalogue-${role}`, credential: '246810', deviceLabel: 'TEST device' }); const user = (await login.json() as { data: SessionView }).data;
      const h = { Cookie: login.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': user.csrfToken, 'Idempotency-Key': randomUUID() };
      assert.equal((await request('/catalogue', { headers: h })).status, role === 'kitchen' ? 403 : 200);
      for (const operation of ['validate', 'import', 'override']) assert.equal((await post(`/catalogue/${operation}`, {}, h)).status, 403);
      assert.equal((await request('/catalogue/history', { headers: h })).status, 403);
    }
    assert.equal((await request('/catalogue', { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await post('/catalogue/validate', sampleCatalogue(), { ...headers, Origin: 'http://attacker.invalid' })).status, 403);
    assert.equal((await post('/catalogue/validate', sampleCatalogue(), { ...headers, 'X-CSRF-Token': 'wrong' })).status, 403);
    const validation = await post('/catalogue/validate', { ...sampleCatalogue(), complete: false }, headers); assert.equal(validation.status, 200); const report = await validation.json() as { data: { valid: boolean; errors: Record<string, string> } }; assert.equal(report.data.valid, false); assert.ok(report.data.errors.complete);
    const reason = 'TEST HTTP catalogue import'; const approve = async () => (await post('/approvals', { approverLoginId: owner.staff.loginId, approverCredential: credential, binding: { action: 'catalogue.import', entityId: 'catalogue', entityVersion: 1, reason } }, headers).then(r => r.json()) as { data: { approvalToken: string } }).data.approvalToken;
    const bodies = [ { expectedVersion: 0, reason, catalogue: sampleCatalogue(), approvalToken: await approve() }, { expectedVersion: 0, reason, catalogue: sampleCatalogue(), approvalToken: await approve() } ]; const keys = [randomUUID(), randomUUID()];
    assert.equal((await post('/catalogue/import', bodies[0], headers)).status, 422);
    const malformed = await post('/catalogue/import', { ...bodies[0], catalogue: { ...sampleCatalogue(), items: [] } }, { ...headers, 'Idempotency-Key': randomUUID() }); assert.equal(malformed.status, 422); assert.ok((await malformed.json() as { error: { fieldErrors: Record<string, string> } }).error.fieldErrors['catalogue.items']);
    const race = await Promise.all(bodies.map((body, i) => post('/catalogue/import', body, { ...headers, 'Idempotency-Key': keys[i] }))); assert.deepEqual(race.map(r => r.status).sort(), [201, 409]); const winner = race.findIndex(r => r.status === 201);
    assert.equal((await post('/catalogue/import', bodies[winner], { ...headers, 'Idempotency-Key': keys[winner] })).status, 201);
    assert.equal((await post('/catalogue/import', { ...bodies[winner], reason: 'TEST changed intent' }, { ...headers, 'Idempotency-Key': keys[winner] })).status, 409);
    const read = await request('/catalogue', { headers }); assert.equal(read.headers.get('cache-control'), 'no-store'); assert.equal((await read.json() as { data: { version: number } }).data.version, 1);
    assert.equal((await request('/catalogue/history?beforeVersion=1e2', { headers })).status, 422);
    assert.equal((await post('/catalogue/preview', { expectedVersion: 1, expectedSettingsVersion: 0, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 1, optionIds: ['test-mild'], chargeIds: [], note: '' }, headers)).status, 422);
    await post('/auth/lock', {}, headers); assert.equal((await request('/catalogue', { headers })).status, 423); assert.equal((await post('/catalogue/import', bodies[winner], { ...headers, 'Idempotency-Key': keys[winner] })).status, 423);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await db.close(); rmSync(dir, { recursive: true, force: true }); }
});
