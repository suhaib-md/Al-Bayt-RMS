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
import { refundBinding, type CorrectionResult, type CreditPreview, type InvoiceCorrections } from '../src/shared/correction-contracts.js';
import { correctionsFixture } from './helpers/corrections-fixture.js';

test('HTTP corrections: access, CSRF, origin, simultaneous credits and refunds, lost responses and restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-corrections-api-')), f = correctionsFixture(join(dir, 'test.sqlite'), new Date().toISOString());
  const operator = f.staff('operator'), kitchen = f.staff('kitchen'), a = f.invoice(), b = f.invoice(), paid = f.cash(b.invoiceId, 43050), owner = f.owner, config = f.config;
  const request = f.items(a.invoiceId, 2), payload = f.issuePayload(request), binding = f.previewCredit(request).binding, grants = [f.grant(binding), f.grant(binding), f.grant(binding)];
  const asked = f.request(paid.paymentId, 43050, 'cash-in-hand', { reopensBalance: true }), approval = f.grant(refundBinding(f.refund(asked.refundId))); f.db.close();
  let executor = createExecutor(config), server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  let root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; const origin = `http://127.0.0.1:${config.port}`;
  const headers = (actor: typeof owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const send = (path: string, body: unknown, extra: Record<string, string>, key: string | null) => fetch(`${root}/api/v1/corrections/${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}), ...extra }, body: JSON.stringify(body) });
  const post = (operation: string, value: unknown, approvalToken: string | null = null, extra: Record<string, string> = headers(owner), key: string | null = randomUUID()) => send(operation, { payload: value, approvalToken }, extra, key);
  const get = (path: string, actor = owner) => fetch(root + '/api/v1/corrections/' + path, { headers: { Cookie: 'rms_session=' + actor.sessionToken } });
  const data = async <T>(response: Response) => (await response.json() as { data: T }).data;
  const stop = async () => { await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await executor.close(); };
  try {
    assert.equal((await post('credit', payload, grants[0], {})).status, 401); assert.equal((await post('credit', payload, grants[0], headers(kitchen))).status, 403);
    assert.equal((await post('credit', payload, grants[0], { ...headers(owner), 'X-CSRF-Token': 'wrong' })).status, 403); assert.equal((await post('credit', payload, grants[0], { ...headers(owner), Origin: 'http://evil.invalid' })).status, 403);
    assert.equal((await post('credit', payload, grants[0], headers(owner), null)).status, 422); assert.equal((await post('credit', payload)).status, 403, 'no approval'); assert.equal((await post('erase', payload)).status, 404);
    const preview = await data<CreditPreview>(await send('credit-preview', request, headers(operator), null)); assert.equal(preview.totals.totalPaise, 43050); assert.equal((await send('credit-preview', request, {}, null)).status, 401);

    const hint = new Promise<number>(resolve => executor.onOrdersChanged(resolve)), credits = await Promise.all(grants.map(token => post('credit', payload, token)));
    assert.deepEqual(credits.map(r => r.status).sort(), [201, 409, 409], 'three devices credit the same items at once: one wins'); await hint;
    assert.equal((await data<InvoiceCorrections>(await get('invoice/' + a.invoiceId))).credits.length, 1);

    assert.equal((await post('approve-refund', { refundId: asked.refundId, expectedVersion: 1, confirmed: true }, approval)).status, 201);
    const complete = { refundId: asked.refundId, expectedVersion: 2, channel: null, reference: null, note: null, confirmed: true }, results = await Promise.all([post('complete-refund', complete), post('complete-refund', complete, null, headers(operator)), post('complete-refund', complete)]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409, 409], 'the cash is handed over once');

    const key = randomUUID(), next = { paymentId: paid.paymentId, expectedLedgerVersion: 99, amountPaise: 1, destination: 'cash-in-hand', reason: 'TEST more', reopensBalance: true, confirmed: true };
    assert.equal((await post('request-refund', next, null, headers(owner), key)).status, 409); assert.equal(await data(await get('operations/' + key)), null, 'a refused request leaves no result');
    const winner = await data<CorrectionResult>(results.find(r => r.status === 201)!); assert.equal(winner.kind === 'refund' && winner.state, 'completed');
    await stop(); executor = createExecutor(config); server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening'); root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const view = await data<InvoiceCorrections>(await get('invoice/' + b.invoiceId)); assert.equal(view.refunds[0].state, 'completed'); assert.equal(view.netReceivedPaise, 0); assert.equal(view.balancePaise, 43050);
    assert.equal((await get('invoice/' + b.invoiceId, kitchen)).status, 403); assert.equal((await get('invoice/' + randomUUID())).status, 404); assert.equal((await get('invoice/not-an-id')).status, 422);
  } finally { await stop(); rmSync(dir, { recursive: true, force: true }); }
});
