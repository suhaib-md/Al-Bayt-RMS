import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, renameSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { createExecutor } from '../src/server/db/executor.js';
import { createApp } from '../src/server/app.js';
import { startBackupService } from '../src/server/backup-service.js';
import { verifyBackupDirectory } from '../src/server/backup.js';
import type { BackupRun, BackupView } from '../src/shared/backup-contracts.js';
import type { SystemHealth } from '../src/shared/contracts.js';
import { backupFixture } from './helpers/backup-fixture.js';

test('HTTP backups need the owner, CSRF and a trusted origin; a backup taken among concurrent order saves is consistent; the service keeps separate copies truthful', async () => {
  const s = backupFixture(new Date().toISOString(), true), { owner } = s.f, operator = s.f.staff('operator'), kitchen = s.f.staff('kitchen');
  s.db.close();
  const executor = createExecutor(s.config), server = createServer(createApp(executor, s.config)); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, service = startBackupService(executor, s.config, 3_600_000);
  const headers = (actor: typeof owner) => ({ Cookie: 'rms_session=' + actor.sessionToken, 'X-CSRF-Token': actor.csrfToken });
  const call = (path: string, body?: unknown, extra: Record<string, string> = headers(owner)) => fetch(root + path, { method: body === undefined ? 'GET' : 'POST', headers: { Origin: `http://127.0.0.1:${s.config.port}`, 'Content-Type': 'application/json', ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = async <T>(response: Response) => (await response.json() as { data: T }).data;
  const backup = (actor = owner, key: string = randomUUID(), extra: Record<string, string> = {}) => call('/api/v1/backups', { confirmed: true }, { ...headers(actor), 'Idempotency-Key': key, ...extra });
  const view = async () => data<BackupView>(await call('/api/v1/backups'));
  try {
    await service.tick();
    assert.equal((await call('/api/v1/backups', undefined, {})).status, 401);
    assert.equal((await call('/api/v1/backups', undefined, headers(operator))).status, 403); assert.equal((await call('/api/v1/backups', undefined, headers(kitchen))).status, 403);
    assert.equal((await backup(operator)).status, 403); assert.equal((await backup(owner, randomUUID(), { 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await backup(owner, randomUUID(), { Origin: 'http://evil.invalid' })).status, 403); assert.equal((await backup(owner, 'not-a-key')).status, 422);
    const listed = await call('/api/v1/backups'); assert.equal(listed.status, 200); assert.equal(listed.headers.get('cache-control'), 'no-store');
    const text = await listed.text(); assert(!text.includes(s.dir) && !text.includes(JSON.stringify(s.dir).slice(1, -1)), 'no machine path reaches the browser');
    const started = (JSON.parse(text) as { data: BackupView }).data;
    assert.equal(started.runs.length, 1, 'the service takes a first scheduled backup when none exists'); assert.equal(started.runs[0].trigger, 'scheduled'); assert.equal(started.runs[0].local.state, 'verified');

    // Order saves race a manual backup through the real database owner.
    const menu = await data<{ version: number; settingsVersion: number }>(await call('/api/v1/catalogue')), day = await data<{ active: { id: string } }>(await call('/api/v1/business-day'));
    const order = () => call('/api/v1/orders/create', { payload: { dayId: day.active.id, expectedSettingsVersion: menu.settingsVersion, expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: { customerName: null, phone: null, pickupMinutes: null, packing: 'none', packingNote: '', note: '' }, additions: [{ intentId: randomUUID(), selection: { expectedVersion: menu.version, expectedSettingsVersion: menu.settingsVersion, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 1, optionIds: ['test-mild'], chargeIds: [], note: 'TEST note' } }], orderChargeIds: [], expectedCatalogueVersion: menu.version, hold: false, confirmed: true }, approvalToken: null }, { ...headers(owner), 'Idempotency-Key': randomUUID() });
    const key = randomUUID(), [made, ...saved] = await Promise.all([backup(owner, key), order(), order(), order(), order(), order(), order()]);
    assert.deepEqual(saved.map(response => response.status), [201, 201, 201, 201, 201, 201]); assert.equal(made.status, 201);
    const run = await data<BackupRun>(made); assert.equal(run.local.state, 'verified'); assert.equal(run.trigger, 'manual');
    const copy = new DatabaseSync(join(s.config.backupPath, run.reference, 'database.sqlite'), { readOnly: true });
    try {
      assert.equal(copy.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok'); assert.equal(copy.prepare('PRAGMA foreign_key_check').all().length, 0);
      const orders = copy.prepare('SELECT id FROM orders').all(); assert(orders.length <= 6);
      for (const row of orders) { assert.equal(Number(copy.prepare('SELECT COUNT(*) n FROM order_lines WHERE order_id=?').get(String(row.id))!.n), 1); assert.equal(Number(copy.prepare('SELECT COUNT(*) n FROM order_revisions WHERE order_id=?').get(String(row.id))!.n), 1); }
      assert.equal(Number(copy.prepare('SELECT COUNT(*) n FROM command_results').get()!.n) >= orders.length, true);
    } finally { copy.close(); }
    assert.equal((await data<BackupRun>(await backup(owner, key))).id, run.id); assert.equal((await view()).runs.filter(r => r.trigger === 'manual').length, 1);

    // AT-19: destination absent, then connected, then away again while a new backup is taken, then back.
    await service.tick();
    let current = await view(); assert.equal(current.status.destination, 'disconnected'); assert.equal(current.status.pendingExternal, 1); assert.equal(current.status.externalCopyAt, null); assert.equal(current.status.localCopyAt, run.local.at);
    let health = (await (await fetch(root + '/api/health')).json() as SystemHealth).checks.backup; assert.equal(health.state, 'unavailable'); assert.match(health.detail, /disconnected; 1 copy pending/); assert(!health.detail.includes(s.dir));
    mkdirSync(s.externalPath); await service.tick();
    current = await view(); assert.equal(current.status.destination, 'connected'); assert.equal(current.status.pendingExternal, 0); assert.equal(current.status.externalCopyAt, run.local.at);
    assert.equal(verifyBackupDirectory(join(s.externalPath, run.reference)).backupId, run.id);
    const away = s.externalPath + '-unplugged'; renameSync(s.externalPath, away);
    const next = await data<BackupRun>(await backup()); await service.tick();
    current = await view(); assert.equal(current.status.destination, 'disconnected'); assert.equal(current.status.localCopyAt, next.local.at); assert.equal(current.status.externalCopyAt, run.local.at); assert.equal(current.status.pendingExternal, 1);
    assert(Date.parse(current.status.localCopyAt!) > Date.parse(current.status.externalCopyAt!), 'the separate recovery point is truthfully older than the local one');
    renameSync(away, s.externalPath); await service.tick();
    current = await view(); assert.equal(current.status.pendingExternal, 0); assert.equal(current.status.externalCopyAt, next.local.at); assert.equal(current.runs.find(r => r.id === next.id)!.external.state, 'verified');
    health = (await (await fetch(root + '/api/health')).json() as SystemHealth).checks.backup; assert.equal(health.state, 'not-configured'); assert.match(health.detail, /same drive/);
  } finally { await service.stop(); await new Promise<void>(resolve => server.close(() => resolve())); await executor.close(); s.close(); }
});
