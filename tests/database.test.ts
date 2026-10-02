import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate, assertSchema, transaction } from '../src/server/db/database.js';
import { seedDevelopment } from '../src/server/db/seed.js';
import { readConfig } from '../src/server/config.js';
import { migrations } from '../src/server/db/migrations.js';

test('migrations and demo seed are repeatable; records survive reopening', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-test-'));
  const path = join(directory, 'test.sqlite');
  const db = openDatabase(path);
  try {
    migrate(db, 'development'); migrate(db, 'development');
    seedDevelopment(db); seedDevelopment(db);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM menu_items').get()?.n, 1);
    assertSchema(db, 'development');
  } finally { db.close(); }
  const reopened = openDatabase(path);
  try { assert.equal(reopened.prepare('SELECT price_paise FROM menu_variants').get()?.price_paise, 18000); }
  finally { reopened.close(); rmSync(directory, { recursive: true }); }
});

test('version-3 access records upgrade to immutable approval grants', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'test', migrations.slice(0, 3));
    db.prepare('INSERT INTO staff(id,display_name,role,credential_hash) VALUES (?,?,?,?)').run('owner', 'TEST Owner', 'owner', 'TEST-HASH');
    db.prepare('INSERT INTO staff(id,display_name,role,credential_hash) VALUES (?,?,?,?)').run('requester', 'TEST Requester', 'operator', 'TEST-HASH');
    db.prepare(`INSERT INTO approval_grants
      (id,token_hash,requester_id,approver_id,action,entity_id,entity_version,amount_paise,reason,created_at,expires_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run('approval', 'TEST-TOKEN-HASH', 'requester', 'owner', 'orders.cancel', 'order', 1, 500, 'TEST reason', '2026-09-30T10:00:00.000Z', '2026-09-30T10:02:00.000Z');
    migrate(db, 'test');
    assert.equal(db.prepare('SELECT reason FROM approval_grants WHERE id=?').get('approval')?.reason, 'TEST reason');
    db.prepare('UPDATE approval_grants SET consumed_at=? WHERE id=?').run('2026-09-30T10:01:00.000Z', 'approval');
    assert.throws(() => db.prepare('UPDATE approval_grants SET consumed_at=? WHERE id=?').run('2026-09-30T10:01:01.000Z', 'approval'), /immutable/);
    assert.throws(() => db.prepare('DELETE FROM approval_grants WHERE id=?').run('approval'), /append-only/);
  } finally { db.close(); }
});

test('foreign keys, integer money and append-only audit are enforced', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'test');
    assert.throws(() => db.prepare('INSERT INTO menu_variants VALUES (?, ?, ?, ?, ?)').run('v', 'missing', 'Full', 100, 1), /FOREIGN KEY/);
    db.prepare('INSERT INTO menu_items (id, english_name, category) VALUES (?, ?, ?)').run('item', 'TEST Item', 'TEST');
    assert.throws(() => db.prepare('INSERT INTO menu_variants VALUES (?, ?, ?, ?, ?)').run('v', 'item', 'Full', 1.5, 1));
    assert.throws(() => db.prepare('INSERT INTO menu_variants VALUES (?, ?, ?, ?, ?)').run('v', 'item', 'Full', -1, 1));
    db.prepare('INSERT INTO audit_events (id, action, entity_id, request_id, details_json) VALUES (?, ?, ?, ?, ?)').run('a', 'test', 'item', 'r', '{}');
    assert.throws(() => db.exec("UPDATE audit_events SET action = 'changed'"), /append-only/);
    assert.throws(() => db.exec('DELETE FROM audit_events'), /append-only/);
  } finally { db.close(); }
});

test('failed transactions roll back and environments cannot be mixed', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'production');
    assert.throws(() => seedDevelopment(db), /development/);
    assert.throws(() => migrate(db, 'development'), /environment mismatch/);
    assert.throws(() => transaction(db, () => {
      db.prepare('INSERT INTO restaurant_tables VALUES (?, ?, ?, ?)').run('one', 'TEST One', 4, 1);
      throw new Error('simulated failure');
    }), /simulated failure/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM restaurant_tables').get()?.n, 0);
  } finally { db.close(); }
});

test('migration drift and future schema versions are rejected', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'test');
    db.exec("UPDATE schema_migrations SET checksum = 'changed'");
    assert.throws(() => migrate(db, 'test'), /modified migration/);
    assert.throws(() => assertSchema(db, 'test'), /incompatible schema/);
  } finally { db.close(); }
});

test('production requires a distinct explicit database; ports are validated', () => {
  assert.throws(() => readConfig({ RMS_ENV: 'production' }), /explicit/);
  assert.throws(() => readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: 'data/development.sqlite' }), /development/);
  assert.throws(() => readConfig({ RMS_PORT: 'invalid' }));
  assert.equal(readConfig({}).host, '127.0.0.1');
});
