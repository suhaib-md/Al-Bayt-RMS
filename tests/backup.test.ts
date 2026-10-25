import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, truncateSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { APP_VERSION } from '../src/shared/contracts.js';
import { readConfig } from '../src/server/config.js';
import { openDatabase, migrate, schemaVersion, transaction } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { getHealth } from '../src/server/health.js';
import {
  backupOperation, backupPolicy, backupRuns, backupTick, externalWork, finishExternalWork, readBackups, recoverInterruptedBackups,
  recoveryStatus, requestBackupInTransaction, retentionKeep, verifyBackupDirectory,
} from '../src/server/backup.js';
import { copyBackupToDestination } from '../src/server/backup-service.js';
import { backupFixture } from './helpers/backup-fixture.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
const folder = (s: ReturnType<typeof backupFixture>, reference: string) => join(s.config.backupPath, reference);

test('a live snapshot is one verified database copy with a manifest, checksum and the committed records', async () => {
  const s = backupFixture(); try {
    const order = s.f.create(), ticket = s.f.op('dispatch', s.f.base(order.orderId)) as { ticketId: string; reference: string };
    const run = await s.backup();
    assert.equal(run.local.state, 'verified'); assert.equal(run.trigger, 'manual'); assert.equal(run.requestedBy, 'test.kot-owner');
    assert.deepEqual(readdirSync(s.config.backupPath), [run.reference]);
    assert.deepEqual(readdirSync(folder(s, run.reference)).sort(), ['database.sqlite', 'manifest.json']);
    const manifest = verifyBackupDirectory(folder(s, run.reference)), file = join(folder(s, run.reference), 'database.sqlite');
    assert.equal(manifest.backupId, run.id); assert.equal(manifest.schemaVersion, schemaVersion); assert.equal(manifest.environment, 'test'); assert.equal(manifest.appVersion, APP_VERSION);
    assert.equal(manifest.database.sha256, createHash('sha256').update(readFileSync(file)).digest('hex'));
    assert.equal(manifest.database.sizeBytes, statSync(file).size); assert.equal(run.local.sizeBytes, statSync(file).size);
    assert.equal(manifest.counts.orders, 1); assert.equal(manifest.counts.audit_events, s.count('audit_events')); assert.equal(manifest.secrets, 'none-outside-database');
    assert(!JSON.stringify(manifest).includes(s.dir.replaceAll('\\', '\\\\')) && !JSON.stringify(manifest).includes(s.dir), 'manifest must not record machine paths');
    const copy = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(copy.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
      assert.equal(copy.prepare('SELECT reference FROM kitchen_documents WHERE id=?').get(ticket.ticketId)!.reference, ticket.reference);
      assert.equal(copy.prepare('PRAGMA journal_mode').get()!.journal_mode, 'delete');
    } finally { copy.close(); }
  } finally { s.close(); }
});

test('records committed while the copy is running are captured whole in a consistent snapshot', async () => {
  const s = backupFixture(); try {
    s.f.create(); let made = 0;
    const run = await s.backup({ rate: 1, onProgress: () => { if (made < 4) { const order = s.f.create(); s.f.op('dispatch', s.f.base(order.orderId)); made++; } } });
    assert.equal(made, 4); assert.equal(run.local.state, 'verified');
    const copy = new DatabaseSync(join(folder(s, run.reference), 'database.sqlite'), { readOnly: true });
    try {
      assert.equal(copy.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok'); assert.equal(copy.prepare('PRAGMA foreign_key_check').all().length, 0);
      const count = (table: string) => s.count(table, copy);
      assert.equal(count('orders'), 5); assert.equal(count('kitchen_documents'), 4); assert.equal(count('print_jobs'), 4);
      // Each dispatch commits its ticket, print request, audit entry and replay result together or not at all.
      for (const row of copy.prepare('SELECT id,order_id FROM kitchen_documents').all()) {
        assert.equal(Number(copy.prepare('SELECT COUNT(*) n FROM print_jobs WHERE document_id=?').get(String(row.id))!.n), 1);
        assert.equal(Number(copy.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='kitchen.dispatch' AND entity_id=?").get(String(row.id))!.n), 1);
        assert.equal(Number(copy.prepare('SELECT COUNT(*) n FROM order_lines WHERE order_id=?').get(String(row.order_id))!.n), 1);
      }
    } finally { copy.close(); }
  } finally { s.close(); }
});

test('altered, truncated or incomplete backup output is rejected by verification', async () => {
  const s = backupFixture(); try {
    const altered = await s.backup(); s.plus(61); const truncated = await s.backup(); s.plus(61); const bare = await s.backup(); s.plus(61); const relabelled = await s.backup();
    const file = (reference: string) => join(folder(s, reference), 'database.sqlite');
    const bytes = readFileSync(file(altered.reference)); bytes[bytes.length - 10] ^= 0xff; writeFileSync(file(altered.reference), bytes);
    assert.throws(() => verifyBackupDirectory(folder(s, altered.reference)), code('BACKUP_INVALID'));
    truncateSync(file(truncated.reference), 8192);
    assert.throws(() => verifyBackupDirectory(folder(s, truncated.reference)), code('BACKUP_INVALID'));
    rmSync(join(folder(s, bare.reference), 'manifest.json'));
    assert.throws(() => verifyBackupDirectory(folder(s, bare.reference)), code('BACKUP_INVALID'));
    const manifestPath = join(folder(s, relabelled.reference), 'manifest.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    writeFileSync(manifestPath, JSON.stringify({ ...manifest, schemaVersion: 99 }));
    assert.throws(() => verifyBackupDirectory(folder(s, relabelled.reference)), code('BACKUP_INVALID'));
    // A copy whose size no longer matches its record is not counted as a usable recovery point.
    assert.equal(backupRuns(s.db, s.config).runs.find(run => run.id === truncated.id)!.local.state, 'missing');
  } finally { s.close(); }
});

test('a failed backup is recorded, leaves no partial output and keeps the last usable copy and its timestamp', async () => {
  const s = backupFixture(); try {
    const first = await s.backup(), firstAt = s.now(); s.plus(30);
    const failed = await s.backup({ freeBytes: () => 4096 });
    assert.equal(failed.local.state, 'failed'); assert.match(failed.local.detail, /storage/i);
    assert.deepEqual(readdirSync(s.config.backupPath), [first.reference]);
    const status = recoveryStatus(s.db, s.config, s.now());
    assert.equal(status.localCopyAt, firstAt); assert.equal(status.lastFailure?.at, s.now()); assert.equal(status.running, false);
    verifyBackupDirectory(folder(s, first.reference));
    // A backup location that cannot be used is a recorded failure, never an exception that stops the service.
    const blocked = join(s.dir, 'blocked'); writeFileSync(blocked, 'not a folder');
    const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: s.config.databasePath, RMS_BACKUP_PATH: blocked });
    s.plus(10); await backupTick(s.db, config, s.now);
    assert.equal(backupRuns(s.db, config).runs[0].local.state, 'failed');
  } finally { s.close(); }
});

test('a manual backup needs the live owner and CSRF token; repeating the request returns the same run without another copy', async () => {
  const s = backupFixture(); try {
    const { owner, ctx } = s.f, operator = s.f.staff('operator'), kitchen = s.f.staff('kitchen'), key = randomUUID();
    const create = (actor: typeof owner, requestKey: string, body: unknown = { confirmed: true }, csrf = actor.csrfToken) => backupOperation(s.db, s.config, actor.sessionToken, csrf, requestKey, 'create', body, ctx);
    await assert.rejects(create(operator, randomUUID()), code('FORBIDDEN')); await assert.rejects(create(kitchen, randomUUID()), code('FORBIDDEN'));
    await assert.rejects(create(owner, randomUUID(), { confirmed: true }, 'wrong'), code('CSRF_REJECTED'));
    await assert.rejects(create(owner, randomUUID(), { confirmed: false }), code('INVALID_REQUEST'));
    await assert.rejects(create(owner, randomUUID(), { confirmed: true, path: 'C:/elsewhere' }), code('INVALID_REQUEST'));
    assert.equal(s.count('backup_runs'), 0);
    const run = await create(owner, key);
    assert.equal(run.local.state, 'verified'); assert.equal(run.trigger, 'manual'); assert.equal(run.requestedBy, owner.staff.loginId);
    const again = await create(owner, key);
    assert.equal(again.id, run.id); assert.equal(s.count('backup_runs'), 1); assert.deepEqual(readdirSync(s.config.backupPath), [run.reference]);
    assert.equal(s.db.prepare("SELECT action FROM audit_events WHERE entity_id=?").get(run.id)!.action, 'backup.request');
    const view = readBackups(s.db, s.config, owner.sessionToken, undefined, ctx);
    assert.equal(view.runs.length, 1); assert.equal(view.canCreate, true); assert.equal(view.policy.source, 'development-proposal');
    assert(!JSON.stringify(view).includes(s.dir), 'the owner view must not expose machine paths');
    assert.throws(() => readBackups(s.db, s.config, operator.sessionToken, undefined, ctx), code('FORBIDDEN'));
    assert.throws(() => readBackups(s.db, s.config, kitchen.sessionToken, undefined, ctx), code('FORBIDDEN'));
  } finally { s.close(); }
});

test('the schedule runs when due, waits after a success or a recent failure, and reports an overdue copy', async () => {
  const s = backupFixture(); try {
    const tick = (options = {}) => backupTick(s.db, s.config, s.now, options), runs = () => backupRuns(s.db, s.config).runs;
    await tick(); assert.equal(runs().length, 1); assert.equal(runs()[0].trigger, 'scheduled'); assert.equal(runs()[0].requestedBy, null); assert.equal(runs()[0].local.state, 'verified');
    const firstAt = s.now();
    s.plus(30); await tick(); assert.equal(runs().length, 1);
    s.plus(31); await tick(); assert.equal(runs().length, 2); const secondAt = s.now();
    s.plus(61); await tick({ freeBytes: () => 4096 }); assert.equal(runs().length, 3); assert.equal(runs()[0].local.state, 'failed');
    s.plus(1); await tick(); assert.equal(runs().length, 3, 'a failed attempt is not retried every tick');
    s.plus(3); const late = recoveryStatus(s.db, s.config, s.now());
    assert.equal(late.localCopyAt, secondAt); assert.notEqual(late.localCopyAt, firstAt); assert.equal(late.overdue, true); assert(late.lastFailure);
    s.plus(2); await tick(); assert.equal(runs().length, 4); assert.equal(runs()[0].local.state, 'verified');
    const recovered = recoveryStatus(s.db, s.config, s.now()); assert.equal(recovered.lastFailure, null); assert.equal(recovered.overdue, false); assert.equal(recovered.localCopyAt, s.now());
  } finally { s.close(); }
});

test('an owner-saved policy replaces the labelled development proposal for interval and retention', async () => {
  const s = backupFixture(); try {
    assert.deepEqual(backupPolicy(s.db, s.now()), { intervalMinutes: 60, hourly: 24, daily: 30, monthly: 12, source: 'development-proposal' });
    await backupTick(s.db, s.config, s.now);
    s.f.save({ ...s.f.settings, backup: { intervalMinutes: 15, hourly: 2, daily: 1, monthly: 0 } }, 1);
    assert.deepEqual(backupPolicy(s.db, s.now()), { intervalMinutes: 15, hourly: 2, daily: 1, monthly: 0, source: 'settings' });
    s.plus(14); await backupTick(s.db, s.config, s.now); assert.equal(s.count('backup_runs'), 1);
    s.plus(2); await backupTick(s.db, s.config, s.now); assert.equal(s.count('backup_runs'), 2);
  } finally { s.close(); }
});

test('a backup requested inside another transaction is carried out by the next tick and its failure stays visible', async () => {
  const s = backupFixture(); try {
    assert.throws(() => requestBackupInTransaction(s.db, 'close', s.f.owner.staff.id, s.now()), /transaction/);
    const id = transaction(s.db, () => requestBackupInTransaction(s.db, 'close', s.f.owner.staff.id, s.now()));
    assert.equal(backupRuns(s.db, s.config).runs[0].local.state, 'requested'); assert.equal(recoveryStatus(s.db, s.config, s.now()).running, true);
    await backupTick(s.db, s.config, s.now);
    const done = backupRuns(s.db, s.config).runs; assert.equal(done.length, 1); assert.equal(done[0].id, id); assert.equal(done[0].trigger, 'close'); assert.equal(done[0].local.state, 'verified');
    s.plus(5); transaction(s.db, () => requestBackupInTransaction(s.db, 'close', s.f.owner.staff.id, s.now()));
    await backupTick(s.db, s.config, s.now, { freeBytes: () => 4096 });
    const failed = backupRuns(s.db, s.config).runs[0]; assert.equal(failed.trigger, 'close'); assert.equal(failed.local.state, 'failed');
    assert.equal(getHealth(s.db, s.config, s.now()).checks.backup.state, 'unavailable');
  } finally { s.close(); }
});

test('a restart marks an interrupted backup failed and removes only its own incomplete output', async () => {
  const s = backupFixture(); try {
    const kept = await s.backup(); s.plus(5);
    const id = transaction(s.db, () => requestBackupInTransaction(s.db, 'scheduled', null, s.now()));
    const reference = String(s.db.prepare('SELECT reference FROM backup_runs WHERE id=?').get(id)!.reference);
    s.db.prepare("INSERT INTO backup_revisions VALUES (?,2,'local','running',?,?)").run(id, s.now(), JSON.stringify({ detail: 'Creating a consistent copy.' }));
    mkdirSync(join(s.config.backupPath, '.incomplete-' + reference)); writeFileSync(join(s.config.backupPath, '.incomplete-' + reference, 'database.sqlite'), 'partial');
    writeFileSync(join(s.config.backupPath, 'owner-note.txt'), 'kept');
    assert.equal(recoverInterruptedBackups(s.db, s.config, s.plus(1)), 1);
    const run = backupRuns(s.db, s.config).runs.find(r => r.id === id)!; assert.equal(run.local.state, 'failed'); assert.match(run.local.detail, /stopped/i);
    assert.deepEqual(readdirSync(s.config.backupPath).sort(), [kept.reference, 'owner-note.txt'].sort());
    assert.equal(recoveryStatus(s.db, s.config, s.now()).localCopyAt, kept.local.at);
    assert.equal(recoverInterruptedBackups(s.db, s.config, s.now()), 0);
  } finally { s.close(); }
});

test('a restart also removes a finished-looking folder whose backup was never recorded as verified', async () => {
  const s = backupFixture(); try {
    const kept = await s.backup(); s.plus(61);
    const id = transaction(s.db, () => requestBackupInTransaction(s.db, 'scheduled', null, s.now()));
    const reference = String(s.db.prepare('SELECT reference FROM backup_runs WHERE id=?').get(id)!.reference);
    s.db.prepare("INSERT INTO backup_revisions VALUES (?,2,'local','running',?,?)").run(id, s.now(), JSON.stringify({ detail: 'Creating a consistent copy.' }));
    // The service stopped after naming the folder but before recording the outcome.
    mkdirSync(join(s.config.backupPath, reference)); writeFileSync(join(s.config.backupPath, reference, 'database.sqlite'), 'unrecorded');
    assert.equal(recoverInterruptedBackups(s.db, s.config, s.plus(1)), 1);
    assert.deepEqual(readdirSync(s.config.backupPath), [kept.reference]);
    assert.equal(backupRuns(s.db, s.config).runs.find(run => run.id === id)!.local.state, 'failed');
  } finally { s.close(); }
});

test('retention keeps the newest copy of each recent hour, day and month in restaurant time and always the newest overall', () => {
  const at = (id: string, iso: string) => ({ id, at: iso });
  const snapshots = [at('A', '2026-08-15T04:30:00.000Z'), at('B', '2026-09-10T03:30:00.000Z'), at('C', '2026-09-10T12:30:00.000Z'), at('D', '2026-10-10T06:30:00.000Z'), at('E', '2026-10-11T03:40:00.000Z'), at('F', '2026-10-11T04:20:00.000Z'), at('G', '2026-10-11T04:50:00.000Z')];
  assert.deepEqual([...retentionKeep(snapshots, { hourly: 2, daily: 2, monthly: 2 })].sort(), ['C', 'D', 'F', 'G']);
  // 23:30 and 00:30 India time fall on different trading-calendar days although both are the same UTC date.
  const midnight = [at('X', '2026-10-10T18:00:00.000Z'), at('Y', '2026-10-10T19:00:00.000Z')];
  assert.deepEqual([...retentionKeep(midnight, { hourly: 1, daily: 1, monthly: 0 })], ['Y']);
  assert.deepEqual([...retentionKeep(midnight, { hourly: 1, daily: 2, monthly: 0 })].sort(), ['X', 'Y']);
  assert.deepEqual([...retentionKeep([at('only', '2026-01-01T00:00:00.000Z')], { hourly: 1, daily: 0, monthly: 0 })], ['only']);
  assert.equal(retentionKeep([], { hourly: 1, daily: 0, monthly: 0 }).size, 0);
});

test('applied retention removes only copies outside the policy and never while the latest backup has failed', async () => {
  const s = backupFixture(); try {
    s.f.save({ ...s.f.settings, backup: { intervalMinutes: 60, hourly: 1, daily: 2, monthly: 0 } }, 1);
    const first = await s.backup(); s.plus(24 * 60); const second = await s.backup(); s.plus(24 * 60);
    await s.backup({ freeBytes: () => 4096 });
    assert.deepEqual(readdirSync(s.config.backupPath).sort(), [first.reference, second.reference].sort(), 'nothing is pruned after a failure');
    s.plus(10); const third = await s.backup();
    assert.deepEqual(readdirSync(s.config.backupPath).sort(), [second.reference, third.reference].sort());
    const pruned = backupRuns(s.db, s.config).runs.find(run => run.id === first.id)!; assert.equal(pruned.local.state, 'pruned');
    assert.equal(recoveryStatus(s.db, s.config, s.now()).localCopyAt, s.now());
  } finally { s.close(); }
});

test('a separate copy is verified by checksum; a disconnected destination keeps pending work and separate recovery times', async () => {
  const s = backupFixture('2026-10-11T10:00:00.000Z', true); try {
    const first = await s.backup(), firstAt = s.now(), localDevice = statSync(dirname(s.config.databasePath)).dev;
    assert.equal(recoveryStatus(s.db, s.config, s.now()).destination, 'unknown');
    assert.deepEqual(externalWork(s.db, s.config, { available: false, device: null }, s.now()), { copies: [], prune: [] });
    let status = recoveryStatus(s.db, s.config, s.now());
    assert.equal(status.destination, 'disconnected'); assert.equal(status.pendingExternal, 1); assert.equal(status.externalCopyAt, null); assert.equal(status.localCopyAt, firstAt);
    let health = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(health.state, 'unavailable'); assert.match(health.detail, /disconnected/i); assert.match(health.detail, /1 cop/); assert(!health.detail.includes(s.dir));
    assert.equal(backupRuns(s.db, s.config).runs[0].external.state, 'pending');

    s.plus(40); const second = await s.backup(), secondAt = s.now(); mkdirSync(s.externalPath);
    const work = externalWork(s.db, s.config, { available: true, device: localDevice }, s.plus(1));
    assert.deepEqual(work.copies.map(task => task.reference), [second.reference, first.reference], 'the newest recovery point is copied first');
    const result = await copyBackupToDestination(work.copies[0], s.externalPath);
    assert.equal(result.ok, true); assert.equal(verifyBackupDirectory(join(s.externalPath, second.reference)).backupId, second.id);
    assert.deepEqual(readdirSync(s.externalPath), [second.reference], 'no partial folder is left beside a verified copy');
    finishExternalWork(s.db, { copied: [{ id: second.id, ok: true, detail: result.detail }], pruned: [] }, s.plus(1));
    status = recoveryStatus(s.db, s.config, s.now());
    assert.equal(status.externalCopyAt, secondAt, 'the separate recovery point is when the data was taken, not when it was copied');
    assert.equal(status.localCopyAt, secondAt); assert.equal(status.pendingExternal, 1); assert.equal(status.destination, 'connected'); assert.equal(status.separateVolume, false);

    const rest = externalWork(s.db, s.config, { available: true, device: localDevice }, s.now());
    assert.deepEqual(rest.copies.map(task => task.id), [first.id]);
    finishExternalWork(s.db, { copied: [{ id: first.id, ...(await copyBackupToDestination(rest.copies[0], s.externalPath)) }], pruned: [] }, s.now());
    health = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(health.state, 'not-configured'); assert.match(health.detail, /same drive/i);
    externalWork(s.db, s.config, { available: true, device: localDevice + 1 }, s.now());
    health = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(recoveryStatus(s.db, s.config, s.now()).separateVolume, true); assert.equal(health.state, 'healthy'); assert.match(health.detail, /Local copy .* Separate copy /);

    // A third backup while the destination is away: local recovery moves on, the separate one truthfully does not.
    s.plus(30); const third = await s.backup(), thirdAt = s.now(); externalWork(s.db, s.config, { available: false, device: null }, s.now());
    status = recoveryStatus(s.db, s.config, s.now());
    assert.equal(status.localCopyAt, thirdAt); assert.equal(status.externalCopyAt, secondAt); assert.equal(status.pendingExternal, 1);
    assert.equal(backupRuns(s.db, s.config).runs.find(run => run.id === third.id)!.external.state, 'pending');
  } finally { s.close(); }
});

test('a separate copy that does not match its checksum is discarded, reported and retried later', async () => {
  const s = backupFixture('2026-10-11T10:00:00.000Z', true); try {
    const run = await s.backup(), device = statSync(dirname(s.config.databasePath)).dev; mkdirSync(s.externalPath);
    const [task] = externalWork(s.db, s.config, { available: true, device }, s.now()).copies;
    const result = await copyBackupToDestination({ ...task, sha256: '0'.repeat(64) }, s.externalPath);
    assert.equal(result.ok, false); assert.match(result.detail, /checksum/i); assert.deepEqual(readdirSync(s.externalPath), []);
    finishExternalWork(s.db, { copied: [{ id: run.id, ...result }], pruned: [] }, s.now());
    const failed = backupRuns(s.db, s.config).runs[0]; assert.equal(failed.external.state, 'failed'); assert.equal(failed.local.state, 'verified');
    assert.equal(recoveryStatus(s.db, s.config, s.now()).externalCopyAt, null); assert.equal(recoveryStatus(s.db, s.config, s.now()).pendingExternal, 1);
    assert.equal(externalWork(s.db, s.config, { available: true, device }, s.plus(1)).copies.length, 0, 'a failed copy waits before retrying');
    const [retry] = externalWork(s.db, s.config, { available: true, device }, s.plus(5)).copies;
    finishExternalWork(s.db, { copied: [{ id: run.id, ...(await copyBackupToDestination(retry, s.externalPath)) }], pruned: [] }, s.now());
    assert.equal(backupRuns(s.db, s.config).runs[0].external.state, 'verified');
    // An existing folder with different content is never overwritten.
    s.plus(10); const other = await s.backup(); mkdirSync(join(s.externalPath, other.reference)); writeFileSync(join(s.externalPath, other.reference, 'database.sqlite'), 'someone else');
    const [next] = externalWork(s.db, s.config, { available: true, device }, s.now()).copies;
    assert.equal((await copyBackupToDestination(next, s.externalPath)).ok, false);
    assert.equal(readFileSync(join(s.externalPath, other.reference, 'database.sqlite'), 'utf8'), 'someone else');
  } finally { s.close(); }
});

test('a separate copy that is no longer at the destination stops counting as a recovery point and is copied again', async () => {
  const s = backupFixture('2026-10-11T10:00:00.000Z', true); try {
    const run = await s.backup(), snapshotAt = s.now(), device = statSync(dirname(s.config.databasePath)).dev; mkdirSync(s.externalPath);
    const [task] = externalWork(s.db, s.config, { available: true, device, present: [] }, s.now()).copies;
    finishExternalWork(s.db, { copied: [{ id: run.id, ...(await copyBackupToDestination(task, s.externalPath)) }], pruned: [] }, s.now());
    assert.equal(externalWork(s.db, s.config, { available: true, device, present: [run.reference] }, s.plus(1)).copies.length, 0);
    assert.equal(recoveryStatus(s.db, s.config, s.now()).externalCopyAt, snapshotAt);
    // The drive comes back empty, or a different drive is connected.
    rmSync(join(s.externalPath, run.reference), { recursive: true });
    assert.equal(externalWork(s.db, s.config, { available: true, device, present: [] }, s.plus(1)).copies.length, 0, 'the lost copy is reported first and copied again after the retry wait');
    const status = recoveryStatus(s.db, s.config, s.now()), view = backupRuns(s.db, s.config).runs[0];
    assert.equal(status.externalCopyAt, null); assert.equal(status.pendingExternal, 1); assert.equal(view.external.state, 'failed'); assert.match(view.external.detail, /no longer/i);
    const [again] = externalWork(s.db, s.config, { available: true, device, present: [] }, s.plus(5)).copies;
    finishExternalWork(s.db, { copied: [{ id: run.id, ...(await copyBackupToDestination(again, s.externalPath)) }], pruned: [] }, s.now());
    assert.equal(recoveryStatus(s.db, s.config, s.now()).externalCopyAt, snapshotAt); assert.equal(backupRuns(s.db, s.config).runs[0].external.state, 'verified');
  } finally { s.close(); }
});

test('separate copies outside the retention policy are listed for removal only after pending copies are complete', async () => {
  const s = backupFixture('2026-10-11T10:00:00.000Z', true); try {
    s.f.save({ ...s.f.settings, backup: { intervalMinutes: 60, hourly: 1, daily: 1, monthly: 0 } }, 1);
    const device = statSync(dirname(s.config.databasePath)).dev; mkdirSync(s.externalPath);
    const copyAll = async () => { const work = externalWork(s.db, s.config, { available: true, device }, s.now()); const copied = []; for (const task of work.copies) copied.push({ id: task.id, ...(await copyBackupToDestination(task, s.externalPath)) }); finishExternalWork(s.db, { copied, pruned: [] }, s.now()); return work; };
    const first = await s.backup(); await copyAll(); s.plus(24 * 60); const second = await s.backup();
    assert.deepEqual((await copyAll()).prune, [], 'nothing is removed while a newer copy is still pending');
    const plan = externalWork(s.db, s.config, { available: true, device }, s.now());
    assert.deepEqual(plan.prune, [{ id: first.id, reference: first.reference }]);
    finishExternalWork(s.db, { copied: [], pruned: [first.id] }, s.now());
    assert.equal(backupRuns(s.db, s.config).runs.find(run => run.id === first.id)!.external.state, 'pruned');
    assert.equal(recoveryStatus(s.db, s.config, s.now()).externalCopyAt, backupRuns(s.db, s.config).runs.find(run => run.id === second.id)!.local.at);
  } finally { s.close(); }
});

test('health reports the backup condition in plain English without paths and never as healthy from a local copy alone', async () => {
  const s = backupFixture(); try {
    let check = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(check.state, 'not-configured'); assert.match(check.detail, /No verified backup yet/);
    await s.backup(); check = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(check.state, 'not-configured'); assert.match(check.detail, /Local copy verified .* IST/); assert.match(check.detail, /does not protect/i);
    assert(!check.detail.includes(s.dir) && !/[A-Za-z]:\\/.test(check.detail));
    s.plus(10); await s.backup({ freeBytes: () => 4096 }); check = getHealth(s.db, s.config, s.now()).checks.backup;
    assert.equal(check.state, 'unavailable'); assert.match(check.detail, /failed/i);
  } finally { s.close(); }
});

test('populated schema 10 data survives migration 11, and backup and restore records cannot be rewritten', async () => {
  const s = backupFixture(); s.close();
  const path = join(s.dir, 'legacy', 'test.sqlite'), old = kitchenFixture(path, 10, '2026-10-11T10:00:00.000Z');
  const order = old.create(); old.op('dispatch', old.base(order.orderId));
  const before = ['orders', 'kitchen_documents', 'print_jobs', 'audit_events', 'command_results'].map(table => Number(old.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n));
  old.db.close();
  const db = openDatabase(path); try {
    migrate(db, 'test');
    assert.equal(Number(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v), migrations.at(-1)!.version);
    assert.deepEqual(['orders', 'kitchen_documents', 'print_jobs', 'audit_events', 'command_results'].map(table => Number(db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n)), before);
    const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: path });
    const id = transaction(db, () => requestBackupInTransaction(db, 'scheduled', null, '2026-10-11T11:00:00.000Z'));
    await backupTick(db, config, () => '2026-10-11T11:00:00.000Z');
    assert.equal(backupRuns(db, config).runs[0].local.state, 'verified'); assert(existsSync(join(config.backupPath, backupRuns(db, config).runs[0].reference)));
    assert.throws(() => db.prepare('UPDATE backup_runs SET trigger_kind=? WHERE id=?').run('manual', id), /immutable/);
    assert.throws(() => db.prepare('DELETE FROM backup_revisions WHERE run_id=?').run(id), /retained/);
    db.prepare("INSERT INTO restore_events VALUES ('r1','2026-10-11T12:00:00.000Z',?,'20261011T110000Z-00000000','2026-10-11T11:00:00.000Z','{}')").run(id);
    assert.throws(() => db.prepare("DELETE FROM restore_events WHERE id='r1'").run(), /retained/);
  } finally { db.close(); rmSync(s.dir, { recursive: true, force: true }); }
});
