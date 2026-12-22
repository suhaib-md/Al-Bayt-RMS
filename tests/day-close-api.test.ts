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
import type { BusinessDayView } from '../src/shared/business-day-contracts.js';
import type { CashView, CloseHistory, ClosePreview, CloseRecord, DayCloseResult } from '../src/shared/day-close-contracts.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

test('HTTP close: access, CSRF, origin, three devices at once, lost response and restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-close-api-')), f = dayCloseFixture(join(dir, 'test.sqlite'), new Date().toISOString(), { movementLimit: 1_000_000 });
  const operator = f.staff('operator'), kitchen = f.staff('kitchen'), owner = f.owner, config = f.config; f.settled(); const movement = f.movement('paid-in', 5000), dayId = f.today(); f.db.close();
  let executor = createExecutor(config), server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  let root = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/business-day`; const origin = `http://127.0.0.1:${config.port}`;
  const headers = (actor: typeof owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const send = (path: string, body: unknown, extra: Record<string, string> = headers(owner), key: string | null = randomUUID()) => fetch(`${root}/${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}), ...extra }, body: JSON.stringify(body) });
  const post = (operation: string, payload: unknown, extra?: Record<string, string>, key?: string | null) => send(operation, { payload, approvalToken: null }, extra, key);
  const get = (path: string, actor = owner) => fetch(root + path, { headers: { Cookie: 'rms_session=' + actor.sessionToken } });
  const data = async <T>(response: Response) => (await response.json() as { data: T }).data;
  const stop = async () => { await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await executor.close(); };
  try {
    for (const [extra, status] of [[{}, 401], [headers(kitchen), 403], [{ ...headers(owner), 'X-CSRF-Token': 'wrong' }, 403], [{ ...headers(owner), Origin: 'http://evil.invalid' }, 403]] as const) assert.equal((await post('cash-movement', movement, extra)).status, status);
    assert.equal((await post('cash-movement', movement, undefined, null)).status, 422); assert.equal((await post('reopen', movement)).status, 404);
    const hint = new Promise<number>(resolve => executor.onDayChanged(resolve)), key = randomUUID(), both = await Promise.all([post('cash-movement', movement, headers(operator), key), post('cash-movement', movement, headers(operator), key)]); assert.deepEqual(both.map(r => r.status), [201, 201]); await hint;
    const cash = await data<CashView>(await get('/cash')); assert.equal(cash.movements.length, 1, 'the same request sent twice is one movement'); assert.equal(cash.drawer!.expectedPaise, 48050); assert.equal((await data<CashView>(await get('/cash', operator))).drawer, null);
    assert.equal((await send('close-preview', { dayId, countedPaise: 48050, responsibleId: null }, headers(operator))).status, 403);
    const preview = await data<ClosePreview>(await send('close-preview', { dayId, countedPaise: 48050, responsibleId: null }, undefined, null)); assert.equal(preview.variancePaise, 0); assert.equal(preview.needsApproval, false);
    const payload = { dayId, countedPaise: 48050, responsibleId: null, varianceReason: null, carryReason: null, previewToken: preview.token, confirmed: true }, keys = [randomUUID(), randomUUID(), randomUUID()], closes = await Promise.all(keys.map(k => post('close', payload, undefined, k)));
    assert.deepEqual(closes.map(r => r.status).sort(), [201, 409, 409], 'one close wins'); const won = keys[closes.findIndex(r => r.status === 201)], lost = keys[closes.findIndex(r => r.status === 409)];
    await stop(); executor = createExecutor(config); server = createServer(createApp(executor, config)); server.listen(0, '127.0.0.1'); await once(server, 'listening'); root = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/business-day`;
    const result = await data<DayCloseResult>(await get('/operations/' + won)); assert.equal(result.kind, 'close'); assert.equal(await data(await get('/operations/' + lost)), null, 'a refused request leaves no result'); assert.equal(await data(await get('/operations/' + won, operator)), null, 'another account cannot read it');
    assert.deepEqual(await data(await post('close', payload, undefined, won)), result, 'a retry after the restart returns the same close');
    const list = await data<CloseHistory>(await get('/closes')); assert.equal(list.closes.length, 1); const record = await data<CloseRecord>(await get('/closes/' + list.closes[0].id)); assert.equal(record.cash!.countedPaise, 48050);
    assert.equal((await get('/closes/' + record.id, operator)).status, 403); assert.equal((await get('/closes', kitchen)).status, 403); assert.equal((await get('/closes?beforeOrdinal=x')).status, 422); assert.equal((await get('/closes/not-an-id')).status, 422); assert.equal((await get('/closes/' + randomUUID())).status, 404);
    const day = await data<BusinessDayView>(await get('', operator)); assert.equal(day.active, null); assert.equal(day.lastClose!.cash, null); assert.equal((await post('cash-movement', movement)).status, 409);
  } finally { await stop(); rmSync(dir, { recursive: true, force: true }); }
});
