import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

test('migration 16 adds cash movements and closes to an existing installation, keeps its open day and guards both', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-close-migration-')), path = join(dir, 'test.sqlite'); let db: ReturnType<typeof openDatabase> | null = null;
  try {
    const f = kitchenFixture(path, 15); f.op('dispatch', f.base(f.create().orderId)); const tables = f.db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'schema_migrations'").all().map(r => String(r.name));
    const read = (d: typeof f.db) => JSON.stringify(tables.map(t => d.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all())), before = read(f.db), actor = f.owner.staff.id; f.db.close();
    db = openDatabase(path); migrate(db, 'test'); assert.equal(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v, 16); assert.equal(read(db), before); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0); assert.equal(db.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
    const day = String(db.prepare('SELECT day_id FROM active_business_day').get()!.day_id), add = (id: string, amount: number, corrects: string | null, approver: string | null = actor) => db!.prepare('INSERT INTO cash_movements(id,day_id,kind,category,amount_paise,reason,corrects_id,approver_id,created_at,actor_id) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, day, 'paid-in', 'extra-change', amount, 'TEST', corrects, approver, '2026-10-11T10:00:00.000Z', actor);
    add('m1', 100, null); assert.throws(() => add('m2', 99, 'm1'), /in full/); assert.throws(() => add('m2', 100, 'm1', null), /CHECK/); add('m2', 100, 'm1'); assert.throws(() => add('m3', 100, 'm1'), /UNIQUE/); assert.throws(() => add('m3', 100, 'm2'), /in full/); assert.throws(() => add('m3', 0, null), /CHECK/);
    assert.throws(() => db!.exec('DELETE FROM active_business_day'), /recorded close/); assert.throws(() => db!.prepare('INSERT INTO cash_movements SELECT NULL,?,id,?,?,1,?,NULL,NULL,?,? FROM business_days').run('m4', 'paid-in', 'x', 'TEST', 'now', 'nobody'), /FOREIGN KEY/);
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});
