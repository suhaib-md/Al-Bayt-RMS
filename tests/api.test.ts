import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/server/app.js';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import type { SystemHealth } from '../src/shared/contracts.js';

test('health API reports unfinished adapters honestly and does not expose business routes', async () => {
  const db = openDatabase(':memory:');
  migrate(db, 'test');
  const server = createServer(createApp(db, readConfig({ RMS_ENV: 'test' })));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const response = await fetch(`${url}/api/health`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = await response.json() as SystemHealth;
    assert.equal(data.readyForTrading, false);
    assert.equal(data.checks.database.state, 'healthy');
    assert.equal(data.checks.printer.state, 'not-configured');
    assert.equal(data.checks.backup.state, 'not-configured');
    assert.equal(JSON.stringify(data).includes('credential_hash'), false);
    assert.equal(JSON.stringify(data).includes('databasePath'), false);
    assert.equal((await fetch(`${url}/api/orders`, { method: 'POST' })).status, 404);
    db.close();
    assert.equal((await fetch(`${url}/api/health`)).status, 503);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
