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
import type { InvoicePayments, PaymentResult, PaymentReview } from '../src/shared/payment-contracts.js';
import type { InvoiceList } from '../src/shared/billing-contracts.js';
import { paymentsFixture } from './helpers/payments-fixture.js';

test('HTTP payments: access, CSRF, origin, request keys, simultaneous settlement, lost responses and restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-payments-api-')), f = paymentsFixture(join(dir, 'test.sqlite'), new Date().toISOString());
  const operator = f.staff('operator'), kitchen = f.staff('kitchen'), a = f.invoice(), b = f.invoice(), owner = f.owner, config = f.config; f.db.close();
  let executor = createExecutor(config), server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  let root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; const origin = `http://127.0.0.1:${config.port}`;
  const headers = (actor: typeof owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const post = (operation: string, payload: unknown, extra: Record<string, string> = headers(operator), key: string | null = randomUUID()) => fetch(`${root}/api/v1/payments/${operation}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}), ...extra }, body: JSON.stringify({ payload, approvalToken: null }) });
  const get = (path: string, actor = operator) => fetch(root + '/api/v1/' + path, { headers: { Cookie: 'rms_session=' + actor.sessionToken } });
  const data = async <T>(response: Response) => (await response.json() as { data: T }).data;
  const stop = async () => { await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await executor.close(); };
  try {
    const cash = { invoiceId: a.invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, tenderedPaise: 50000, received: true };
    assert.equal((await post('cash', cash, {})).status, 401); assert.equal((await post('cash', cash, headers(kitchen))).status, 403);
    assert.equal((await post('cash', cash, { ...headers(operator), 'X-CSRF-Token': 'wrong' })).status, 403); assert.equal((await post('cash', cash, { ...headers(operator), Origin: 'http://evil.invalid' })).status, 403);
    assert.equal((await post('cash', cash, headers(operator), null)).status, 422); assert.equal((await post('cash', { ...cash, changePaise: 0 })).status, 422, 'change is calculated here, not supplied'); assert.equal((await post('gateway', cash)).status, 404);

    const hint = new Promise<number>(resolve => executor.onOrdersChanged(resolve));
    const results = await Promise.all([post('cash', cash), post('cash', cash, headers(owner)), post('upi', { invoiceId: a.invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, reference: null })]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409, 409], 'three devices settle at once: one wins'); await hint;
    const view = await data<InvoicePayments>(await get('payments/invoice/' + a.invoiceId)); assert.equal(view.payments.length, 1); assert.equal(view.confirmedPaise + view.pendingPaise, 43050);

    const key = randomUUID(), upi = { invoiceId: b.invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, reference: 'TEST-UTR-1' };
    const first = await data<PaymentResult>(await post('upi', upi, headers(operator), key));
    await stop(); executor = createExecutor(config); server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening'); root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    assert.deepEqual(await data<PaymentResult>(await get('payments/operations/' + key)), first, 'the outcome is found after a restart'); assert.deepEqual(await data<PaymentResult>(await post('upi', upi, headers(operator), key)), first);
    assert.equal(await data<PaymentResult | null>(await get('payments/operations/' + key, owner)), null, 'outcomes are private to the account that sent them');
    assert.equal((await data<PaymentReview>(await get('payments/review'))).pending.length >= 1, true); assert.equal((await get('payments/review', kitchen)).status, 403);
    assert.deepEqual((await data<InvoiceList>(await get('billing/invoices?status=pending'))).invoices.some(i => i.id === b.invoiceId), true); assert.equal((await get('billing/invoices?status=nonsense')).status, 422);
    assert.equal((await get('payments/invoice/' + randomUUID())).status, 404); assert.equal((await get('payments/invoice/not-an-id')).status, 422);
  } finally { await stop(); rmSync(dir, { recursive: true, force: true }); }
});
