import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate, openDatabase } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

test('migration 14 adds payments to an existing installation without touching its records, and the database itself guards amounts and order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-payment-migration-')), path = join(dir, 'test.sqlite'), at = '2026-10-25T10:00:00.000Z';
  try {
    const f = kitchenFixture(path, 13, at), order = f.create(), actor = f.owner.staff.id, dayId = String(f.db.prepare('SELECT day_id FROM active_business_day').get()!.day_id), doc = randomUUID(), invoice = randomUUID();
    f.db.prepare("INSERT INTO kitchen_documents(id,kind,order_id,reference,created_at,actor_id,payload_json) VALUES (?,'invoice',?,'T/1',?,?,'{}')").run(doc, order.orderId, at, actor);
    f.db.prepare("INSERT INTO invoices(id,number,series,financial_year,sequence,order_id,day_id,document_id,issued_at,actor_id,payable_paise,origin,payload_json) VALUES (?,'T/1','T','2627',1,?,?,?,?,?,1000,'test','{}')").run(invoice, order.orderId, dayId, doc, at, actor);
    const tables = ['orders', 'order_revisions', 'invoices', 'kitchen_documents', 'audit_events'], dump = (db: typeof f.db) => tables.map(t => JSON.stringify(db.prepare(`SELECT * FROM ${t}`).all())); const before = dump(f.db); f.db.close();
    const db = openDatabase(path);
    try {
      migrate(db, 'test'); assert.equal(Number(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v), migrations.at(-1)!.version); assert.deepEqual(dump(db), before); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
      const pay = (amount: number, tendered = amount, change = 0) => { const id = randomUUID(); db.prepare("INSERT INTO payments(id,invoice_id,order_id,day_id,method,amount_paise,tendered_paise,change_paise,created_at,actor_id) VALUES (?,?,?,?,'cash',?,?,?,?,?)").run(id, invoice, order.orderId, dayId, amount, tendered, change, at, actor); return id; };
      const event = (id: string, version: number, state: string) => db.prepare("INSERT INTO payment_events(payment_id,version,state,day_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,'{}')").run(id, version, state, dayId, at, actor);
      assert.throws(() => pay(1001), /exceed the invoice/); assert.throws(() => pay(0), /CHECK/); assert.throws(() => pay(100, 200, 50), /CHECK/);
      const id = pay(600); assert.throws(() => event(id, 1, 'reversed'), /in order/); assert.throws(() => event(id, 2, 'confirmed'), /in order/); event(id, 1, 'confirmed');
      assert.throws(() => pay(401), /exceed the invoice/); assert.throws(() => event(id, 2, 'rejected'), /in order/); assert.throws(() => event(id, 2, 'confirmed'), /in order/);
      event(id, 2, 'reversed'); assert.throws(() => event(id, 3, 'confirmed'), /in order/); const next = pay(1000); event(next, 1, 'pending'); assert.throws(() => pay(1), /exceed the invoice/);
    } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
