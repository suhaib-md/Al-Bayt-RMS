import { test } from 'node:test';
import assert from 'node:assert/strict';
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
import type { Diagnostic } from '../src/server/diagnostics.js';

const origin = 'http://127.0.0.1:14321';

test('HTTP access boundary enforces setup, sessions, CSRF, roles and revocation', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-auth-api-'));
  const databasePath = join(directory, 'auth.sqlite');
  const ownerCredential = 'TEST-API-Owner-Strong-42!';
  const diagnostics: Diagnostic[] = [];
  const config = readConfig({ RMS_ENV: 'test', RMS_PORT: '14321', RMS_DATABASE_PATH: databasePath });
  const executor = createExecutor(config);
  const server = createServer(createApp(executor, config, entry => diagnostics.push(entry)));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: { Origin: origin, 'Content-Type': 'application/json', ...init.headers } });
  try {
    assert.equal((await request('/api/v1/auth/login', { method: 'POST', body: '{}' })).status, 422);
    assert.equal((await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
    const initial = await request('/api/v1/setup/status');
    assert.equal(initial.status, 200);
    assert.equal((await initial.json() as { data: { ownerConfigured: boolean } }).data.ownerConfigured, false);
    const ownerInput = { loginId: 'test.api-owner', displayName: 'TEST API Owner', credential: ownerCredential, deviceLabel: 'TEST API' };
    const bootstrapRace = await Promise.all([
      request('/api/v1/setup/owner', { method: 'POST', body: JSON.stringify(ownerInput) }),
      request('/api/v1/setup/owner', { method: 'POST', body: JSON.stringify(ownerInput) }),
    ]);
    assert.deepEqual(bootstrapRace.map(response => response.status).sort(), [201, 409]);
    const bootstrap = bootstrapRace.find(response => response.status === 201)!;
    assert.equal(bootstrap.status, 201);
    const ownerCookie = bootstrap.headers.get('set-cookie')!.split(';')[0];
    assert.match(bootstrap.headers.get('set-cookie')!, /HttpOnly/i);
    assert.match(bootstrap.headers.get('set-cookie')!, /SameSite=Strict/i);
    const owner = (await bootstrap.json() as { data: { csrfToken: string; staff: { id: string } } }).data;
    assert.ok(ownerCookie.startsWith('rms_session='));
    assert.equal((await request('/api/v1/setup/owner', { method: 'POST', body: JSON.stringify({ loginId: 'test.other', displayName: 'TEST Other', credential: ownerCredential, deviceLabel: 'TEST API' }) })).status, 409);
    assert.equal((await request('/api/v1/auth/me', { headers: { Cookie: 'rms_session=%E0%A4%A' } })).status, 401);
    assert.equal((await request('/api/v1/auth/me', { headers: { Cookie: ownerCookie, 'Sec-Fetch-Site': 'same-site' } })).status, 403);

    const create = await request('/api/v1/staff', { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': owner.csrfToken }, body: JSON.stringify({ loginId: 'test.api-counter', displayName: 'TEST API Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }) });
    assert.equal(create.status, 201);
    const operator = (await create.json() as { data: { id: string } }).data;
    assert.equal((await request('/api/v1/staff', { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': 'wrong' }, body: '{}' })).status, 403);
    assert.equal((await request(`/api/v1/staff/${operator.id}/status`, { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': owner.csrfToken }, body: JSON.stringify({ active: 'false', reason: 'TEST invalid coercion' }) })).status, 422);

    const burst = await Promise.all(Array.from({ length: 6 }, () => request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ loginId: 'test.api-counter', credential: '000000', deviceLabel: 'TEST API Till' }) })));
    assert.ok(burst.filter(response => response.status === 429).length >= 4);
    assert.ok(burst.filter(response => response.status === 401).length <= 2);
    let lockedResponse: Response | undefined;
    for (let attempt = 0; attempt < 5 && !lockedResponse; attempt++) {
      const response = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ loginId: 'test.api-counter', credential: '000000', deviceLabel: 'TEST API Till' }) });
      if (response.status === 423) lockedResponse = response;
      else assert.equal(response.status, 401);
    }
    assert.equal(lockedResponse?.status, 423);
    assert.ok(Number(lockedResponse?.headers.get('retry-after')) > 0);
    const ownerUnlock = await request(`/api/v1/staff/${operator.id}/unlock`, { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': owner.csrfToken }, body: JSON.stringify({ reason: 'TEST verified API unlock' }) });
    assert.equal(ownerUnlock.status, 200);

    const operatorLogin = await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ loginId: 'test.api-counter', credential: '246810', deviceLabel: 'TEST API Till' }) });
    assert.equal(operatorLogin.status, 200);
    const operatorCookie = operatorLogin.headers.get('set-cookie')!.split(';')[0];
    const denied = await request('/api/v1/staff', { headers: { Cookie: operatorCookie } });
    assert.equal(denied.status, 403);
    assert.equal(JSON.stringify(await denied.json()).includes('246810'), false);

    const lock = await request('/api/v1/auth/lock', { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': owner.csrfToken }, body: '{}' });
    assert.equal(lock.status, 200);
    const lockedMe = await request('/api/v1/auth/me', { headers: { Cookie: ownerCookie } });
    assert.equal((await lockedMe.json() as { data: { locked: boolean } }).data.locked, true);
    const lockedSession = (await request('/api/v1/auth/me', { headers: { Cookie: ownerCookie } }).then(r => r.json()) as { data: { csrfToken: string } }).data;
    const unlock = await request('/api/v1/auth/unlock', { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': lockedSession.csrfToken }, body: JSON.stringify({ credential: ownerCredential }) });
    assert.equal(unlock.status, 200);
    const refreshedOwner = (await unlock.json() as { data: { csrfToken: string } }).data;

    const revoke = await request(`/api/v1/staff/${operator.id}/revoke-sessions`, { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': refreshedOwner.csrfToken }, body: JSON.stringify({ reason: 'TEST lost device' }) });
    assert.equal(revoke.status, 200);
    assert.equal((await request('/api/v1/auth/me', { headers: { Cookie: operatorCookie } })).status, 401);
    const disable = await request(`/api/v1/staff/${operator.id}/status`, { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': refreshedOwner.csrfToken }, body: JSON.stringify({ active: false, reason: 'TEST staff departure' }) });
    assert.equal(disable.status, 200);
    assert.equal((await request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ loginId: 'test.api-counter', credential: '246810', deviceLabel: 'TEST API Till' }) })).status, 401);
    assert.equal((await request('/api/v1/staff')).status, 401);
    const logout = await request('/api/v1/auth/logout', { method: 'POST', headers: { Cookie: ownerCookie, 'X-CSRF-Token': refreshedOwner.csrfToken }, body: '{}' });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie')!, /Max-Age=0/i);
    assert.equal((await request('/api/v1/auth/me', { headers: { Cookie: ownerCookie } })).status, 401);
    assert.equal(JSON.stringify(diagnostics).includes(ownerCredential), false);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await executor.close();
    const inspection = openDatabase(databasePath);
    try {
      const persisted = {
        staff: inspection.prepare('SELECT login_id,display_name,credential_hash,disabled_reason FROM staff').all(),
        attempts: inspection.prepare('SELECT login_key,source_hash,result_code FROM auth_attempts').all(),
        sessions: inspection.prepare('SELECT token_hash,csrf_hash,device_label FROM auth_sessions').all(),
        audits: inspection.prepare('SELECT action,entity_id,details_json FROM audit_events').all(),
      };
      assert.equal(JSON.stringify(persisted).includes(ownerCredential), false);
    } finally {
      inspection.close();
      rmSync(directory, { recursive: true });
    }
  }
});
