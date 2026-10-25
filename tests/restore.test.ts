import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { readConfig } from '../src/server/config.js';
import { openDatabase, schemaVersion } from '../src/server/db/database.js';
import { readSession } from '../src/server/auth.js';
import { backupRuns, readBackups, backupTick } from '../src/server/backup.js';
import { claimPrintJob, readPrintJob } from '../src/server/printing.js';
import { restoreBackup } from '../src/server/restore.js';
import { createExecutor } from '../src/server/db/executor.js';
import { kitchenCredential } from './helpers/kitchen-fixture.js';
import { backupFixture } from './helpers/backup-fixture.js';

const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
const rows = (db: DatabaseSync, table: string, key: string) => db.prepare(`SELECT * FROM ${table} ORDER BY ${key}`).all().map(row => JSON.stringify(row));
const isolated = (s: ReturnType<typeof backupFixture>, name = 'isolated', environment = 'test') => readConfig({ RMS_ENV: environment, RMS_DATABASE_PATH: join(s.dir, name, 'test.sqlite') });

test('a backup restores into an isolated installation with matching counts and content, leaving the live data untouched', async () => {
  const s = backupFixture(); try {
    const first = s.f.create(), ticket = s.f.op('dispatch', s.f.base(first.orderId)) as { ticketId: string; jobId: string }, held = s.f.create(true);
    const run = await s.backup(), backedUpAt = s.now();
    const before = Object.fromEntries(['orders', 'order_lines', 'kitchen_documents', 'audit_events', 'settings_revisions', 'catalogue_revisions', 'staff'].map(table => [table, s.count(table)]));
    s.plus(10); const later = s.f.create();
    const target = isolated(s), report = restoreBackup(join(s.config.backupPath, run.reference), target, () => s.plus(5));
    assert.equal(report.matches, true); assert.equal(report.backupId, run.id); assert.equal(report.backupCreatedAt, backedUpAt); assert.equal(report.restoredAt, s.now());
    assert.deepEqual(report.schemaVersion, { backup: schemaVersion, restored: schemaVersion });
    for (const [table, expected] of Object.entries(before)) assert.deepEqual(report.counts[table], { backup: expected, restored: expected }, table);
    const restored = openDatabase(target.databasePath); try {
      for (const [table, key] of [['orders', 'id'], ['order_lines', 'id'], ['kitchen_documents', 'ordinal'], ['settings_revisions', 'version'], ['catalogue_revisions', 'version']]) {
        const live = new Set(rows(s.db, table, key));
        for (const row of rows(restored, table, key)) assert(live.has(row), `${table} content differs from the live record`);
      }
      assert.deepEqual(restored.prepare('SELECT id FROM orders ORDER BY id').all().map(row => row.id), [first.orderId, held.orderId].sort());
      assert.equal(restored.prepare('SELECT 1 FROM orders WHERE id=?').get(later.orderId), undefined, 'work after the recovery point is not in the restored copy');
      assert.equal(restored.prepare('SELECT reference FROM kitchen_documents WHERE id=?').get(ticket.ticketId)!.reference, s.db.prepare('SELECT reference FROM kitchen_documents WHERE id=?').get(ticket.ticketId)!.reference);
      assert.equal(restored.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
    } finally { restored.close(); }
    assert.equal(s.count('orders'), 3); assert.equal(readPrintJob(s.db, ticket.jobId).state, 'pending'); assert.equal(s.count('restore_events'), 0);
    assert(!readdirSync(dirname(target.databasePath)).some(name => name.endsWith('.restoring') || name.endsWith('.owner-lock')));
  } finally { s.close(); }
});

test('a restored copy never resumes unfinished printing or backups on its own, signs everyone out and records the restore', async () => {
  const s = backupFixture(); try {
    const order = s.f.create(), ticket = s.f.op('dispatch', s.f.base(order.orderId)) as { jobId: string };
    const run = await s.backup(); s.plus(8);
    const target = isolated(s), report = restoreBackup(join(s.config.backupPath, run.reference), target, s.now);
    assert.equal(report.quarantinedPrintRequests, 1); assert.equal(report.interruptedBackups, 1); assert(report.revokedSessions >= 1);
    const restored = openDatabase(target.databasePath); try {
      assert.equal(claimPrintJob(restored, target, s.now()), null, 'no print request may be sent automatically after a restore');
      const job = readPrintJob(restored, ticket.jobId);
      assert.equal(job.state, 'uncertain'); assert.match(job.detail, /restored/i); assert.equal(job.history[0].actor, 'recovery'); assert.equal(job.history.at(-1)!.state, 'pending');
      // The copy contains its own backup still marked as running; it is closed as not completed, never treated as usable.
      const own = backupRuns(restored, target).runs.find(r => r.id === run.id)!;
      assert.equal(own.local.state, 'failed'); assert.match(own.local.detail, /restore/i);
      assert.throws(() => readSession(restored, target, s.f.owner.sessionToken, s.f.ctx, { allowLocked: false, touch: false }), code('AUTH_REQUIRED'));
      const event = restored.prepare('SELECT * FROM restore_events').all();
      assert.equal(event.length, 1); assert.equal(event[0].backup_id, run.id); assert.equal(event[0].backup_reference, run.reference);
      // A restored installation starts its own schedule; the recovery point it came from stays visible to the owner.
      await backupTick(restored, target, s.now);
      assert.equal(backupRuns(restored, target).runs[0].local.state, 'verified'); assert(existsSync(join(target.backupPath, backupRuns(restored, target).runs[0].reference)));
    } finally { restored.close(); }
    assert.equal(readSession(s.db, s.config, s.f.owner.sessionToken, s.f.ctx, { allowLocked: true, touch: false }).staff.loginId, s.f.owner.staff.loginId);
  } finally { s.close(); }
});

test('the owner view of a restored installation states the recovery point it was restored from', async () => {
  const s = backupFixture(); try {
    const run = await s.backup(), backedUpAt = s.now(); s.plus(5);
    const target = isolated(s); restoreBackup(join(s.config.backupPath, run.reference), target, s.now);
    assert.equal(readBackups(s.db, s.config, s.f.owner.sessionToken, undefined, s.f.ctx).restore, null);
    const restored = openDatabase(target.databasePath); try {
      assert.deepEqual({ ...restored.prepare('SELECT restored_at,backup_created_at,backup_reference FROM restore_events').get() }, { restored_at: s.now(), backup_created_at: backedUpAt, backup_reference: run.reference });
    } finally { restored.close(); }
  } finally { s.close(); }
});

test('restore refuses an occupied target, another environment, a damaged copy and a backup from a newer release', async () => {
  const s = backupFixture(); try {
    const run = await s.backup(), source = join(s.config.backupPath, run.reference), file = join(source, 'database.sqlite');
    assert.throws(() => restoreBackup(source, s.config, s.now), code('RESTORE_TARGET_EXISTS'), 'the live database is never overwritten');
    const occupied = isolated(s, 'occupied'); mkdirSync(dirname(occupied.databasePath), { recursive: true }); writeFileSync(occupied.databasePath, 'existing data');
    assert.throws(() => restoreBackup(source, occupied, s.now), code('RESTORE_TARGET_EXISTS')); assert.equal(readFileSync(occupied.databasePath, 'utf8'), 'existing data');
    assert.throws(() => restoreBackup(source, isolated(s, 'training', 'training'), s.now), code('INCOMPATIBLE_BACKUP'));
    // Replacing production data is the guarded maintenance procedure (P18), never this tool.
    const production = readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: join(s.dir, 'production', 'live.sqlite'), RMS_MAINTENANCE: 'true' });
    assert.throws(() => restoreBackup(source, production, s.now), code('RESTORE_UNAVAILABLE')); assert(!existsSync(dirname(production.databasePath)));
    assert(!existsSync(isolated(s, 'training', 'training').databasePath));

    // A backup whose schema history goes beyond this release.
    s.plus(61); const newer = await s.backup(), newerFolder = join(s.config.backupPath, newer.reference), newerFile = join(newerFolder, 'database.sqlite');
    const copy = new DatabaseSync(newerFile); copy.prepare("INSERT INTO schema_migrations(version,name,checksum) VALUES (?,'from_a_newer_release','unknown')").run(schemaVersion + 1); copy.close();
    const manifestPath = join(newerFolder, 'manifest.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const applied = (() => { const db = new DatabaseSync(newerFile, { readOnly: true }); try { return db.prepare('SELECT version,checksum FROM schema_migrations ORDER BY version').all(); } finally { db.close(); } })();
    writeFileSync(manifestPath, JSON.stringify({ ...manifest, schemaVersion: schemaVersion + 1, migrationDigest: createHash('sha256').update(applied.map(row => `${row.version}:${row.checksum}`).join('|')).digest('hex'), database: { ...manifest.database, sizeBytes: statSync(newerFile).size, sha256: createHash('sha256').update(readFileSync(newerFile)).digest('hex') } }));
    assert.throws(() => restoreBackup(newerFolder, isolated(s, 'newer'), s.now), code('INCOMPATIBLE_BACKUP')); assert(!existsSync(isolated(s, 'newer').databasePath));

    const bytes = readFileSync(file); bytes[bytes.length - 20] ^= 0xff; writeFileSync(file, bytes);
    assert.throws(() => restoreBackup(source, isolated(s, 'damaged'), s.now), code('BACKUP_INVALID')); assert(!existsSync(isolated(s, 'damaged').databasePath));
  } finally { s.close(); }
});

test('the recovery command verifies a backup folder and restores it only into an empty isolated location', async () => {
  const s = backupFixture(); try {
    s.f.create(); const run = await s.backup(), source = join(s.config.backupPath, run.reference), target = join(s.dir, 'drill', 'test.sqlite');
    const command = (args: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/recovery.ts', ...args], { encoding: 'utf8', env: { ...process.env, RMS_ENV: 'test', RMS_DATABASE_PATH: target, ...env } });
    const verified = command(['verify', source]); assert.equal(verified.status, 0, verified.stderr); assert.match(verified.stdout, /Backup verified/); assert.match(verified.stdout, new RegExp(run.reference));
    const restored = command(['restore', source]); assert.equal(restored.status, 0, restored.stderr);
    assert.match(restored.stdout, /orders\s+1\s+1\s+match/); assert.match(restored.stdout, /All record counts match/); assert.match(restored.stdout, /not sent automatically/i); assert(existsSync(target));
    const again = command(['restore', source]); assert.equal(again.status, 1); assert.match(again.stderr, /empty, separate database location/); assert(!/at .*restore\.ts/.test(again.stderr), 'operators see a plain message, not a stack trace');
    assert.equal(command(['restore', source], { RMS_DATABASE_PATH: s.config.databasePath }).status, 1, 'the live database path is refused');
    assert.equal(command(['erase', source]).status, 1);
  } finally { s.close(); }
});

test('a restored copy starts as its own service: staff sign in again, saved orders and tickets open, and nothing is printed', async () => {
  const s = backupFixture(new Date().toISOString()); try {
    const order = s.f.create(), ticket = s.f.op('dispatch', s.f.base(order.orderId)) as { ticketId: string; jobId: string; reference: string }, run = await s.backup();
    const target = isolated(s); restoreBackup(join(s.config.backupPath, run.reference), target);
    const executor = createExecutor(target), context = { requestId: 'restore-drill', sourceHash: 'TEST-restore-drill' }; try {
      await assert.rejects(executor.session(s.f.owner.sessionToken, context, false, false, false), code('AUTH_REQUIRED'));
      const owner = await executor.login({ loginId: s.f.owner.staff.loginId, credential: kitchenCredential, deviceLabel: 'TEST restore drill' }, context);
      const detail = await executor.orderDetail(owner.sessionToken, order.orderId, undefined, context);
      assert.equal(detail.order.id, order.orderId); assert.equal(detail.order.lines[0].sentQuantity, 2);
      const kitchen = await executor.kitchen(owner.sessionToken, undefined, undefined, context);
      assert.equal(kitchen.tickets[0].document.reference, ticket.reference); assert.equal(kitchen.jobs[0].state, 'uncertain');
      assert.equal(await executor.claimPrint(), null, 'the restored service has nothing it may print on its own');
      const own = await executor.backupOperation(owner.sessionToken, owner.csrfToken, randomUUID(), 'create', { confirmed: true }, context);
      const backups = await executor.backups(owner.sessionToken, undefined, context);
      assert.equal(backups.restore?.reference, run.reference); assert.equal(own.local.state, 'verified'); assert.equal(backups.status.localCopyAt, own.local.at); assert.equal((await executor.health()).checks.database.state, 'healthy');
    } finally { await executor.close(); }
  } finally { s.close(); }
});
