import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import type { BillingPreview } from '../src/shared/billing-contracts.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

test('HTTP billing preview needs billing access, CSRF and a trusted origin, computes from saved records and changes nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-billing-api-')), f = kitchenFixture(join(dir, 'test.sqlite'), Number.MAX_SAFE_INTEGER, new Date().toISOString());
  const operator = f.staff('operator'), kitchen = f.staff('kitchen'), order = f.create(), version = f.detail(order.orderId).order.version, config = f.config; f.db.close();
  const executor = createExecutor(config), server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = (actor: typeof f.owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const preview = (body: unknown, extra: Record<string, string> = headers(f.owner)) => fetch(root + '/api/v1/billing/preview', { method: 'POST', headers: { Origin: `http://127.0.0.1:${config.port}`, 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body) });
  const body = { orderId: order.orderId, expectedVersion: version, discount: { kind: 'percent', basisPoints: 1000, reason: 'TEST regular guest' } };
  try {
    assert.equal((await preview(body, {})).status, 401);
    assert.equal((await preview(body, headers(kitchen))).status, 403);
    assert.equal((await preview(body, { ...headers(f.owner), 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await preview(body, { ...headers(f.owner), Origin: 'http://evil.invalid' })).status, 403);
    const injected = await preview({ ...body, totals: { payablePaise: 1 } }); assert.equal(injected.status, 422);
    assert.equal((await preview({ ...body, expectedVersion: version + 1 })).status, 409);
    const response = await preview(body, headers(operator)); assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = (await response.json() as { data: BillingPreview }).data;
    assert.equal(result.calculation.totals.discountPaise, 4100); assert.equal(result.calculation.totals.payablePaise, 36900);
    assert.equal(result.authority.requiresApproval, true, 'TEST discount limits are not set, so approval is required');
    assert.equal(result.calculation.origin, 'test'); assert.equal(result.previewOnly, true);
    const again = (await (await preview(body, headers(operator))).json() as { data: BillingPreview }).data;
    assert.equal(again.calculation.token, result.calculation.token, 'a repeated preview is identical and allocates nothing');
    assert.equal((await executor.orderDetail(f.owner.sessionToken, order.orderId, undefined, { requestId: 'TEST', sourceHash: 'TEST' })).order.version, version);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); await executor.close(); rmSync(dir, { recursive: true, force: true }); }
});
