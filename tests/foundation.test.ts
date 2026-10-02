import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { openDatabase, migrate, assertSchema, transaction } from '../src/server/db/database.js';
import { spawnSync } from 'node:child_process';
import { migrations } from '../src/server/db/migrations.js';
import { seedDevelopment } from '../src/server/db/seed.js';
import { readConfig } from '../src/server/config.js';
import { executeCommand, appendAudit, requireVersion, retryBusy, type CommandContext } from '../src/server/db/commands.js';
import { createExecutor } from '../src/server/db/executor.js';
import { acquireOwnership } from '../src/server/db/ownership.js';
import { diagnosticLogger } from '../src/server/diagnostics.js';

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'rms-foundation-'));
  return { dir, path: join(dir, 'with spaces.sqlite'), cleanup: () => {
    assert.ok(relative(resolve(tmpdir()), resolve(dir)).startsWith('rms-foundation-'));
    rmSync(dir, { recursive: true });
  } };
}
test('training identity is separate; invalid values cannot leak into config errors', () => {
  assert.equal(readConfig({ RMS_ENV: 'training' }).environment, 'training');
  assert.throws(() => readConfig({ RMS_PORT: 'SECRET_SENTINEL' }), e => e instanceof Error && !e.message.includes('SECRET_SENTINEL'));
  for (const env of ['development', 'test', 'training']) assert.throws(() => readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: `data/${env}.sqlite` }));
  const db = openDatabase(':memory:');
  try { migrate(db, 'training'); seedDevelopment(db); assert.throws(() => migrate(db, 'production'), /environment mismatch/); assertSchema(db, 'training'); }
  finally { db.close(); }
});
test('version-1 migration preserves records; failed later migration rolls back atomically', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'development', [migrations[0]]); seedDevelopment(db);
    const before = db.prepare('SELECT * FROM installation').get();
    migrate(db, 'development'); assertSchema(db, 'development');
    assert.deepEqual(db.prepare('SELECT * FROM installation').get(), before);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM menu_items').get()?.n, 1);
    assert.throws(() => migrate(db, 'development', [...migrations, { version: migrations.length + 1, name: 'failing_test', sql: 'CREATE TABLE rollback_probe (id INTEGER); INSERT INTO nonexistent VALUES (1);' }]));
    assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='rollback_probe'").get(), undefined);
    assertSchema(db, 'development');
    db.prepare('INSERT INTO schema_migrations (version,name,checksum) VALUES (99,?,?)').run('future', 'unknown');
    assert.throws(() => migrate(db, 'development'), /migration/);
  } finally { db.close(); }
});
test('bounded lock retry and durable pragmas use real SQLite contention', async () => {
  const f = fixture(); const first = openDatabase(f.path); const second = openDatabase(f.path);
  try {
    migrate(first, 'test');
    assert.equal(first.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal');
    assert.equal(first.prepare('PRAGMA synchronous').get()?.synchronous, 2);
    assert.equal(first.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1);
    first.exec('BEGIN IMMEDIATE');
    await assert.rejects(retryBusy(() => second.exec('BEGIN IMMEDIATE')), /service is busy/);
    first.exec('ROLLBACK');
    await retryBusy(() => { second.exec('BEGIN IMMEDIATE'); second.exec('ROLLBACK'); });
  } finally { first.close(); second.close(); f.cleanup(); }
});
test('controlled internal command: replay, mismatch, stale version, rollback and immutable audit', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'test');
    db.prepare('INSERT INTO staff(id,display_name,role,credential_hash) VALUES (?,?,?,?)').run('test-actor', 'TEST Actor', 'owner', 'TEST-NOT-A-CREDENTIAL');
    db.exec("CREATE TABLE command_probe (id TEXT PRIMARY KEY, value INTEGER NOT NULL, version INTEGER NOT NULL) STRICT; INSERT INTO command_probe VALUES ('test',0,1)");
    let authorized = 0;
    const ctx: CommandContext = { actorId: 'test-actor', requestKey: randomUUID(), requestId: 'test-request', authorize: () => { authorized++; }, now: () => '2026-09-17T00:00:00.000Z', id: () => randomUUID() };
    const schema = z.object({ value: z.number().int().min(0), version: z.number().int().positive() }).strict();
    const command = (context: CommandContext, raw: unknown, fail = false) => executeCommand(db, context, 'test.update', schema, raw, payload => {
      const row = db.prepare('SELECT version FROM command_probe WHERE id=?').get('test')!;
      requireVersion(Number(row.version), payload.version);
      db.prepare('UPDATE command_probe SET value=?, version=version+1 WHERE id=? AND version=?').run(payload.value, 'test', payload.version);
      appendAudit(db, context, { action: 'test.update', entityId: 'test', reason: 'Synthetic test change' });
      if (fail) throw Error('simulated failure');
      return { version: payload.version + 1, value: payload.value };
    });
    assert.deepEqual(command(ctx, { value: 4, version: 1 }), { value: 4, version: 2 });
    assert.deepEqual(command(ctx, { version: 1, value: 4 }), { value: 4, version: 2 });
    assert.equal(authorized, 2);
    assert.throws(() => command(ctx, { value: 5, version: 1 }), /different data/);
    assert.throws(() => command({ ...ctx, requestKey: randomUUID() }, { value: 5, version: 1 }), /changed/);
    assert.throws(() => command({ ...ctx, requestKey: randomUUID() }, { value: 5, version: 2 }, true), /simulated/);
    assert.equal(db.prepare('SELECT value FROM command_probe').get()?.value, 4);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM audit_events').get()?.n, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM command_results').get()?.n, 1);
    assert.throws(() => db.exec('DELETE FROM audit_events'), /append-only/);
    assert.throws(() => command({ ...ctx, authorize: () => { throw Error('denied'); } }, { value: 4, version: 1 }), /denied/);
    assert.throws(() => command(ctx, { value: 'unsafe', version: 1 }), /fields/);
  } finally { db.close(); }
});
test('executor owns DB, bounds queue, closes and reopens without stale ownership', async () => {
  const f = fixture(); const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: f.path });
  const executor = createExecutor(config);
  try {
    assert.equal((await executor.health()).environment, 'test');
    assert.throws(() => acquireOwnership(f.path), /ownership/);
    const results = await Promise.allSettled(Array.from({ length: 70 }, () => executor.health()));
    assert.ok(results.some(r => r.status === 'rejected'));
  } finally { await executor.close(); }
  assert.equal(existsSync(f.path + '.owner-lock'), false);
  const second = createExecutor(config);
  try { assert.equal((await second.health()).checks.database.state, 'healthy'); }
  finally { await second.close(); f.cleanup(); }
});
test('diagnostics rotate and only persist allowed fields', () => {
  const f = fixture(); const file = join(f.dir, 'service.log');
  try {
    writeFileSync(file, 'x'.repeat(1024 * 1024));
    const log = diagnosticLogger(file);
    log({ requestId: 'test', method: 'POST', status: 400, code: 'INVALID_JSON', password: 'SECRET_SENTINEL' } as Parameters<typeof log>[0]);
    assert.ok(existsSync(file + '.1'));
    assert.ok(!readFileSync(file, 'utf8').includes('SECRET_SENTINEL'));
  } finally { f.cleanup(); }
});
test('command replay persists across restart without invoking mutation again', () => {
  const f = fixture();
  const ctx: CommandContext = { actorId: 'internal-test', requestId: 'test', requestKey: randomUUID(), authorize: () => {} };
  let db = openDatabase(f.path);
  try {
    migrate(db, 'test');
    executeCommand(db, ctx, 'test.persist', z.object({ value: z.number().int() }).strict(), { value: 42 }, p => p);
    db.close(); db = openDatabase(f.path);
    assert.deepEqual(executeCommand(db, ctx, 'test.persist', z.object({ value: z.number().int() }).strict(), { value: 42 }, () => { throw Error('must not run'); }), { value: 42 });
  } finally { db.close(); f.cleanup(); }
});
test('production executor does not migrate automatically and mismatched identity rejects', async () => {
  const f = fixture();
  const bad = createExecutor(readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: f.path }));
  await assert.rejects(bad.health(), /unavailable/); await bad.close();
  assert.equal(existsSync(f.path + '.owner-lock'), false);
  const db = openDatabase(f.path);
  try { migrate(db, 'production'); } finally { db.close(); }
  const prod = createExecutor(readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: f.path }));
  try { assert.equal((await prod.health()).environment, 'production'); } finally { await prod.close(); }
  const training = createExecutor(readConfig({ RMS_ENV: 'training', RMS_DATABASE_PATH: f.path }));
  await assert.rejects(training.health(), /unavailable/); await training.close();
  f.cleanup();
});
test('production CLI requires maintenance, refuses fixtures and respects service ownership', () => {
  const f = fixture();
  const env = { ...process.env, RMS_ENV: 'production', RMS_DATABASE_PATH: f.path, RMS_MAINTENANCE: 'false' };
  const run = (action: string) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', action], { env, encoding: 'utf8', timeout: 10000 });
  try {
    assert.notEqual(run('migrate').status, 0);
    assert.equal(existsSync(f.path), false);
    env.RMS_MAINTENANCE = 'true';
    assert.equal(run('migrate').status, 0);
    assert.notEqual(run('seed').status, 0);
    const release = acquireOwnership(f.path);
    try { assert.notEqual(run('migrate').status, 0); } finally { release(); }
  } finally { f.cleanup(); }
});
test('async transaction callbacks reject before running any mutation', () => {
  const db = openDatabase(':memory:'); let called = false;
  try { assert.throws(() => transaction(db, async () => { called = true; }), /synchronous/); assert.equal(called, false); }
  finally { db.close(); }
});
