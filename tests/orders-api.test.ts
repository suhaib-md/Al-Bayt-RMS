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
import { openDatabase } from '../src/server/db/database.js';
import { emptySettings } from '../src/shared/settings-contracts.js';
import { sampleCatalogue } from '../src/shared/catalogue-contracts.js';
import { emptyOrderMeta, type OrderDetail, type OrderResult, type OrderList } from '../src/shared/order-contracts.js';
import type { SessionView } from '../src/shared/auth-contracts.js';

test('real HTTP order edits race atomically; replay/outcome are actor scoped; CSRF/roles/fields are enforced', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-orders-api-')), path = join(directory, 'test.sqlite'); const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: path, RMS_PORT: '14326' });
  const executor = createExecutor(config), hints: number[] = []; const unsubscribe = executor.onOrdersChanged(cursor => hints.push(cursor)); const server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, origin = 'http://127.0.0.1:14326', credential = 'TEST-Order-API-42!';
  const request = (path: string, body?: unknown, headers: Record<string,string> = {}) => fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  try {
    const bootstrap = await request('/api/v1/setup/owner', { loginId: 'test.order-api', displayName: 'TEST Order API Owner', credential, deviceLabel: 'TEST api' }); const owner = (await bootstrap.json() as { data: SessionView }).data, ownerHeaders = { Cookie: bootstrap.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': owner.csrfToken };
    const actors: Record<string, Record<string,string>> = {};
    for (const role of ['operator','kitchen']) { await request('/api/v1/staff', { loginId: `test.order-${role}`, displayName: `TEST ${role}`, role, credentialKind: 'pin', credential: '246810' }, ownerHeaders); const login = await request('/api/v1/auth/login', { loginId: `test.order-${role}`, credential: '246810', deviceLabel: `TEST ${role}` }); const session = (await login.json() as { data: SessionView }).data; actors[role] = { Cookie: login.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': session.csrfToken }; }
    const grant = async (action: string, entityId: string, entityVersion: number, reason: string) => (await (await request('/api/v1/approvals', { approverLoginId: owner.staff.loginId, approverCredential: credential, binding: { action, entityId, entityVersion, reason } }, ownerHeaders)).json() as { data: { approvalToken: string } }).data.approvalToken;
    const settings = emptySettings(); settings.limits.orderWriter = 'operator'; settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
    const settingReason = 'TEST order API policy'; assert.equal((await request('/api/v1/settings', { expectedVersion: 0, settings, effectiveAt: null, reason: settingReason, approvalToken: await grant('settings.update', 'restaurant-settings', 1, settingReason) }, { ...ownerHeaders, 'Idempotency-Key': randomUUID() })).status, 201);
    const menu = sampleCatalogue(); menu.items.forEach(item => { item.variants.forEach(v => { v.taxProfileId = 'test-zero'; }); item.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-zero'; })); }); menu.charges.forEach(c => { c.taxProfileId = 'test-zero'; }); const menuReason = 'TEST order API menu'; await request('/api/v1/catalogue/import', { catalogue: menu, expectedVersion: 0, reason: menuReason, approvalToken: await grant('catalogue.import', 'catalogue', 1, menuReason) }, { ...ownerHeaders, 'Idempotency-Key': randomUUID() });
    const opening = (await (await request('/api/v1/business-day', undefined, ownerHeaders)).json() as { data: { serverLocalDate: string } }).data; const day = (await (await request('/api/v1/business-day/open', { tradingDate: opening.serverLocalDate, openingFloatPaise: 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, { ...ownerHeaders, 'Idempotency-Key': randomUUID() })).json() as { data: { id: string } }).data;
    const selection = { expectedVersion: 1, expectedSettingsVersion: 1, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 1, optionIds: ['test-mild'], chargeIds: [], note: '' };
    const input = { dayId: day.id, expectedSettingsVersion: 1, expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection }], orderChargeIds: [], expectedCatalogueVersion: 1, hold: true, confirmed: true }, key = randomUUID();
    const write = (operation: string, payload: unknown, headers: Record<string,string> = ownerHeaders, requestKey = randomUUID()) => request(`/api/v1/orders/${operation}`, { payload, approvalToken: null }, { ...headers, 'Idempotency-Key': requestKey });
    assert.equal((await write('create', input, actors.kitchen)).status, 403); assert.equal((await write('create', input, { ...ownerHeaders, 'X-CSRF-Token': 'bad' })).status, 403); assert.equal((await write('create', input, { ...ownerHeaders, Origin: 'http://bad.invalid' })).status, 403); assert.equal((await write('create', { ...input, sentQuantity: 1 })).status, 422);
    const response = await write('create', input, ownerHeaders, key); assert.equal(response.status, 201); const saved = (await response.json() as { data: OrderResult }).data; assert.deepEqual((await (await write('create', input, ownerHeaders, key)).json() as { data: OrderResult }).data, saved); assert.equal(hints.length, 1);
    assert.deepEqual((await (await request(`/api/v1/orders/operations/${key}`, undefined, ownerHeaders)).json() as { data: OrderResult }).data, saved); assert.equal((await (await request(`/api/v1/orders/operations/${key}`, undefined, actors.operator)).json() as { data: null }).data, null);
    const payload = { orderId: saved.orderId, expectedVersion: 1, expectedSettingsVersion: 1, expectedSessionId: null, expectedSessionVersion: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection }], noteChanges: [], orderChargeIds: [], expectedCatalogueVersion: 1, hold: true, reason: 'TEST concurrent edit', confirmed: true };
    const race = await Promise.all([write('save', payload), write('save', payload, actors.operator)]); assert.deepEqual(race.map(r => r.status).sort(), [201,409]); assert.equal(hints.length, 2);
    const read = await request(`/api/v1/orders/${saved.orderId}`, undefined, ownerHeaders); assert.equal(read.headers.get('cache-control'), 'no-store'); const record = (await read.json() as { data: OrderDetail }).data; assert.equal(record.order.lines.length, 2); assert.equal(record.order.version, 2); assert.equal((await request('/api/v1/orders', undefined, actors.kitchen)).status, 403);
    assert.equal((await request('/api/v1/orders?beforeOrdinal=1e2', undefined, ownerHeaders)).status, 422); const list = (await (await request('/api/v1/orders?filter=held', undefined, ownerHeaders)).json() as { data: OrderList }).data; assert.equal(list.orders.length, 1); assert.equal(JSON.stringify(list).includes('customerName'), false);
    await request('/api/v1/auth/lock', {}, ownerHeaders); assert.equal((await write('create', input, ownerHeaders, key)).status, 423);
  } finally { unsubscribe(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); await executor.close(); const db = openDatabase(path); try { assert.equal(db.prepare('SELECT COUNT(*) n FROM orders').get()!.n, 1); assert.equal(db.prepare('SELECT COUNT(*) n FROM order_lines').get()!.n, 2); } finally { db.close(); rmSync(directory, { recursive: true }); } }
});
