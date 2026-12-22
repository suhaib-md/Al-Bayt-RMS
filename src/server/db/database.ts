import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './migrations.js';
import type { Config } from '../config.js';

export const schemaVersion = migrations.at(-1)!.version;
const checksum = (sql: string) => createHash('sha256').update(sql).digest('hex');
/** Identifies an applied schema history so a backup can be matched to a compatible release. */
export const digestMigrations = (applied: readonly Record<string, unknown>[]) => checksum(applied.map(row => `${row.version}:${row.checksum}`).join('|'));
export const knownMigrationDigest = (through: number) => digestMigrations(migrations.filter(m => m.version <= through).map(m => ({ version: m.version, checksum: checksum(m.sql) })));

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  if (work.constructor.name === 'AsyncFunction') throw new Error('Transaction callbacks must be synchronous.');
  db.exec('BEGIN IMMEDIATE');
  try { const result = work(); if (result && typeof (result as { then?: unknown }).then === 'function') throw new Error('Transaction callbacks must be synchronous.'); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}

export function openDatabase(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 250;');
  return db;
}

export function migrate(db: DatabaseSync, environment: Config['environment'], plan: readonly { version: number; name: string; sql: string; rebuild?: boolean }[] = migrations) {
  // SQLite's table-rebuild procedure needs record-link enforcement off around the whole transaction; links are checked before commit.
  const appliedVersions = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get() ? db.prepare('SELECT version FROM schema_migrations').all().map(row => Number(row.version)) : [];
  const rebuild = plan.some(migration => migration.rebuild && !appliedVersions.includes(migration.version));
  if (rebuild) db.exec('PRAGMA foreign_keys = OFF');
  try { transaction(db, () => {
    db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;`);
    const applied = db.prepare('SELECT version, checksum FROM schema_migrations ORDER BY version').all();
    const existing = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='installation'").get();
    if (existing) assertEnvironment(db, environment);
    for (const [index, row] of applied.entries()) {
      if (row.version !== index + 1) throw new Error('Unknown or modified migration sequence.');
      const known = plan.find(m => m.version === row.version);
      if (!known || checksum(known.sql) !== row.checksum) throw new Error('Unknown or modified migration. Use a compatible application release.');
    }
    for (const migration of plan) {
      if (applied.some(row => row.version === migration.version)) continue;
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations (version, name, checksum) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, checksum(migration.sql));
    }
    db.prepare("INSERT OR IGNORE INTO installation (id, environment, created_at) VALUES (1, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))").run(environment);
    assertEnvironment(db, environment);
    if (rebuild && db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Migration would leave broken record links. Nothing was changed.');
  }); }
  finally { if (rebuild) db.exec('PRAGMA foreign_keys = ON'); }
}

function assertEnvironment(db: DatabaseSync, environment: Config['environment']) {
  const row = db.prepare('SELECT environment FROM installation WHERE id = 1').get();
  if (row?.environment !== environment) throw new Error('Database environment mismatch. Use a separate database for each environment.');
}

export function assertSchema(db: DatabaseSync, environment: Config['environment']) {
  const applied = db.prepare('SELECT version, checksum FROM schema_migrations ORDER BY version').all();
  if (applied.length !== migrations.length || migrations.some((m, i) =>
    applied[i]?.version !== m.version || applied[i]?.checksum !== checksum(m.sql))) {
    throw new Error('Database migrations required or incompatible schema. Run db:migrate during maintenance.');
  }
  assertEnvironment(db, environment);
}
