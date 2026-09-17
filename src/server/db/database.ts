import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './migrations.js';
import type { Config } from '../config.js';

export const schemaVersion = migrations.at(-1)!.version;
const checksum = (sql: string) => createHash('sha256').update(sql).digest('hex');

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try { const result = work(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}

export function openDatabase(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
  return db;
}

export function migrate(db: DatabaseSync, environment: Config['environment']) {
  transaction(db, () => {
    db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;`);
    const applied = db.prepare('SELECT version, checksum FROM schema_migrations ORDER BY version').all();
    for (const row of applied) {
      const known = migrations.find(m => m.version === row.version);
      if (!known || checksum(known.sql) !== row.checksum) throw new Error('Unknown or modified migration. Use a compatible application release.');
    }
    for (const migration of migrations) {
      if (applied.some(row => row.version === migration.version)) continue;
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations (version, name, checksum) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, checksum(migration.sql));
    }
    db.prepare('INSERT OR IGNORE INTO installation (id, environment) VALUES (1, ?)').run(environment);
    assertEnvironment(db, environment);
  });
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
