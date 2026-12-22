import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import type { BillingPreview, BillingResult, InvoiceDetail, InvoiceList } from '../src/shared/billing-contracts.js';
import { billsFixture } from './helpers/bills-fixture.js';

test('HTTP billing: access, CSRF, origin, request keys, concurrent issue, lost-response recovery, lists and duplicates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-invoices-api-')), b = billsFixture(join(dir, 'test.sqlite'), new Date().toISOString());
  const operator = b.staff('operator'), kitchen = b.staff('kitchen'), order = b.create(), other = b.create(), owner = b.owner, config = b.config; b.db.close();
  const executor = createExecutor(config), server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, origin = `http://127.0.0.1:${config.port}`;
  const headers = (actor: typeof owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const post = (path: string, body: unknown, extra: Record<string, string> = headers(operator), key: string | null = randomUUID()) => fetch(root + '/api/v1/billing/' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}), ...extra }, body: JSON.stringify(body) });
  const get = (path: string, actor = operator) => fetch(root + '/api/v1/billing/' + path, { headers: { Cookie: 'rms_session=' + actor.sessionToken } });
  const data = async <T>(response: Response) => (await response.json() as { data: T }).data;
  const ctx = { requestId: 'TEST', sourceHash: 'TEST' };
  try {
    const version = (await executor.orderDetail(owner.sessionToken, order.orderId, undefined, ctx)).order.version;
    const p = await data<BillingPreview>(await post('preview', { orderId: order.orderId, expectedVersion: version, discount: null }, headers(operator), null));
    assert.equal(p.issue.available, true); assert.equal(p.destination, 'Takeaway');
    const body = { payload: { orderId: order.orderId, expectedVersion: version, previewToken: p.calculation.token, discount: null, split: null, particulars: { type: 'standard', customerName: null }, print: true, confirmed: true }, approvalToken: null };
    assert.equal((await post('issue', body, {})).status, 401);
    assert.equal((await post('issue', body, headers(kitchen))).status, 403);
    assert.equal((await post('issue', body, { ...headers(operator), 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await post('issue', body, { ...headers(operator), Origin: 'http://evil.invalid' })).status, 403);
    assert.equal((await post('issue', body, headers(operator), null)).status, 422, 'a request key is required');
    assert.equal((await post('issue', { ...body, payload: { ...body.payload, totals: { payablePaise: 1 } } })).status, 422, 'totals cannot be supplied');

    // Two devices issue the same bill at once: exactly one invoice; the other is told the order changed.
    const [first, second] = await Promise.all([post('issue', body), post('issue', body, headers(owner))]);
    assert.deepEqual([first.status, second.status].sort(), [201, 409]);
    const winner = first.status === 201 ? first : second;
    const result = await data<Extract<BillingResult, { kind: 'issued' }>>(winner);
    assert.equal(result.invoices[0].number.startsWith('TEST/'), true);

    // A lost response: the same key returns the committed invoice, and the outcome endpoint finds it.
    const key = randomUUID(), otherVersion = (await executor.orderDetail(owner.sessionToken, other.orderId, undefined, ctx)).order.version;
    const q = await data<BillingPreview>(await post('preview', { orderId: other.orderId, expectedVersion: otherVersion, discount: null }, headers(operator), null));
    const otherBody = { payload: { ...body.payload, orderId: other.orderId, expectedVersion: otherVersion, previewToken: q.calculation.token, print: false }, approvalToken: null };
    const once1 = await data<BillingResult>(await post('issue', otherBody, headers(operator), key));
    const retried = await post('issue', otherBody, headers(operator), key); assert.equal(retried.status, 201);
    assert.deepEqual(await data<BillingResult>(retried), once1);
    assert.deepEqual(await data<BillingResult>(await get('operations/' + key)), once1);
    assert.equal(await data<BillingResult | null>(await get('operations/' + key, owner)), null, 'outcomes are private to the account that sent them');
    assert.equal(await data<BillingResult | null>(await get('operations/' + randomUUID())), null);

    const list = await data<InvoiceList>(await get('invoices'));
    assert.equal(list.invoices.length, 2); assert(list.invoices[0].issuedAt >= list.invoices[1].issuedAt);
    assert.equal((await data<InvoiceList>(await get('invoices?q=' + encodeURIComponent(order.reference)))).invoices.length, 1);
    assert.equal((await get('invoices?q=x&q=y')).status, 422);
    const today = (await executor.businessDay(owner.sessionToken, ctx)).active!.tradingDate;
    assert.equal((await data<InvoiceList>(await get('invoices?tradingDate=' + today))).invoices.length, 2);
    assert.equal((await data<InvoiceList>(await get('invoices?tradingDate=2000-01-01'))).invoices.length, 0);
    assert.equal((await get('invoices?tradingDate=yesterday')).status, 422);
    assert.equal((await get('invoices?beforeOrdinal=abc')).status, 422);
    assert.equal((await get('invoices', kitchen)).status, 403);
    const detail = await data<InvoiceDetail>(await get('invoices/' + result.invoices[0].id));
    assert.equal(detail.number, result.invoices[0].number); assert.match(detail.text, /INVOICE/); assert.doesNotMatch(detail.text, /DUPLICATE/); assert.match(detail.duplicateText, /DUPLICATE/);
    assert.equal((await get('invoices/' + randomUUID())).status, 404);
    assert.equal((await get('invoices/not-an-id')).status, 422);

    const duplicate = await post('duplicate', { payload: { invoiceId: result.invoices[0].id, reason: 'TEST customer copy', confirmed: true }, approvalToken: null });
    assert.equal(duplicate.status, 201); assert.equal((await data<BillingResult>(duplicate)).kind, 'duplicate-queued');
    assert.equal((await post('duplicate', { payload: { invoiceId: result.invoices[0].id, reason: 'TEST', confirmed: true }, approvalToken: null }, headers(kitchen))).status, 403);
    assert.equal((await post('unknown', body)).status, 404);
    const after = await data<InvoiceDetail>(await get('invoices/' + result.invoices[0].id));
    assert.equal(after.printJobs.filter(job => job.duplicate).length, 1); assert.equal(after.number, detail.number);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); await executor.close(); rmSync(dir, { recursive: true, force: true }); }
});
