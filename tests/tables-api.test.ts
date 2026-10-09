import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import { readConfig } from '../src/server/config.js';
import type { SessionView } from '../src/shared/auth-contracts.js';
import type { TableGridView } from '../src/shared/table-contracts.js';

test('table grid HTTP boundary authenticates, denies kitchen/cross-site reads and rejects state injection', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-tables-api-')); const config = readConfig({ RMS_ENV: 'test', RMS_PORT: '14324', RMS_DATABASE_PATH: join(directory, 'tables.sqlite') });
  const executor = createExecutor(config); const server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => fetch(base + path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }), headers: { Origin: 'http://127.0.0.1:14324', 'Content-Type': 'application/json', ...headers } });
  try {
    assert.equal((await request('/api/v1/tables')).status, 401);
    const response = await request('/api/v1/setup/owner', 'POST', { loginId: 'test.tables-api', displayName: 'TEST Table API Owner', credential: 'TEST-Table-API-42!', deviceLabel: 'TEST tables API' }); const session = (await response.json() as { data: SessionView }).data; const ownerHeaders = { Cookie: response.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': session.csrfToken };
    for (const role of ['operator', 'kitchen']) {
      await request('/api/v1/staff', 'POST', { loginId: `test.table-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, ownerHeaders);
      const login = await request('/api/v1/auth/login', 'POST', { loginId: `test.table-${role}`, credential: '246810', deviceLabel: 'TEST table client' }); const headers = { Cookie: login.headers.get('set-cookie')!.split(';')[0] };
      assert.equal((await request('/api/v1/tables', 'GET', undefined, headers)).status, role === 'operator' ? 200 : 403);
    }
    const grid = await request('/api/v1/tables', 'GET', undefined, ownerHeaders); assert.equal(grid.headers.get('cache-control'), 'no-store'); const data = (await grid.json() as { data: TableGridView }).data; assert.equal(data.origin, 'unconfigured'); assert.deepEqual(data.tables, []); assert.equal(data.evidence, 'configured');
    assert.equal((await request('/api/v1/tables', 'GET', undefined, { ...ownerHeaders, 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await request('/api/v1/tables?state=occupied', 'GET', undefined, ownerHeaders).then(r => r.json()) as { data: TableGridView }).data.tables.length, 0);
    assert.equal((await request('/api/v1/tables', 'POST', { state: 'occupied' }, ownerHeaders)).status, 404);
    await request('/api/v1/auth/lock', 'POST', {}, ownerHeaders); assert.equal((await request('/api/v1/tables', 'GET', undefined, ownerHeaders)).status, 423);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await executor.close(); rmSync(directory, { recursive: true }); }
});
