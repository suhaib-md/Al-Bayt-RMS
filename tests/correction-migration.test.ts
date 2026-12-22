import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate, openDatabase } from '../src/server/db/database.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

test('migration 15 adds credits and refunds to an existing installation without touching its records, and the database guards limits and order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-correction-migration-')), path = join(dir, 'test.sqlite'), at = '2026-10-25T10:00:00.000Z';
  try {
    const f = kitchenFixture(path, 14, at), order = f.create(), actor = f.owner.staff.id, dayId = String(f.db.prepare('SELECT day_id FROM active_business_day').get()!.day_id), doc = randomUUID(), invoice = randomUUID();
    const document = (db: typeof f.db, id: string, kind: string) => db.prepare('INSERT INTO kitchen_documents(id,kind,order_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,\'{}\')').run(id, kind, order.orderId, id.slice(0, 16), at, actor);
    const pay = (db: typeof f.db, amount: number) => { const id = randomUUID(); db.prepare("INSERT INTO payments(id,invoice_id,order_id,day_id,method,amount_paise,tendered_paise,change_paise,created_at,actor_id) VALUES (?,?,?,?,'cash',?,?,0,?,?)").run(id, invoice, order.orderId, dayId, amount, amount, at, actor); return id; };
    const paymentEvent = (db: typeof f.db, id: string, version: number, state: string) => db.prepare("INSERT INTO payment_events(payment_id,version,state,day_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,'{}')").run(id, version, state, dayId, at, actor);
    document(f.db, doc, 'invoice'); assert.throws(() => document(f.db, randomUUID(), 'credit-note'), /CHECK/);
    f.db.prepare("INSERT INTO invoices(id,number,series,financial_year,sequence,order_id,day_id,document_id,issued_at,actor_id,payable_paise,origin,payload_json) VALUES (?,'T/1','T','2627',1,?,?,?,?,?,1000,'test','{}')").run(invoice, order.orderId, dayId, doc, at, actor);
    f.db.prepare('INSERT INTO invoice_allocations VALUES (?,?,?,2)').run(invoice, order.orderId, 'line');
    const paid = pay(f.db, 600); paymentEvent(f.db, paid, 1, 'confirmed');
    const tables = ['orders', 'order_revisions', 'invoices', 'kitchen_documents', 'print_jobs', 'payments', 'payment_events', 'audit_events'], dump = (db: typeof f.db) => tables.map(t => JSON.stringify(db.prepare(`SELECT * FROM ${t}`).all())); const before = dump(f.db); f.db.close();
    const db = openDatabase(path);
    try {
      migrate(db, 'test'); assert.deepEqual(dump(db), before); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0); assert.throws(() => db.exec('DELETE FROM kitchen_documents'), /retained/);
      let n = 0; const credit = (total: number, quantity = 0) => { const id = randomUUID(), d = randomUUID(); n++; db.exec('SAVEPOINT credit'); try { document(db, d, 'credit-note'); db.prepare("INSERT INTO credit_notes(id,number,series,financial_year,sequence,invoice_id,order_id,day_id,document_id,issued_at,actor_id,approver_id,total_paise,reason,payload_json) VALUES (?,?,'C','2627',?,?,?,?,?,?,?,?,?,'TEST','{}')").run(id, 'C/' + n, n, invoice, order.orderId, dayId, d, at, actor, actor, total); db.prepare("INSERT INTO credit_lines(credit_id,invoice_id,order_id,line_ref,quantity,next,total_paise) VALUES (?,?,?,'line',?,'final',?)").run(id, invoice, order.orderId, quantity, total); db.exec('RELEASE credit'); return id; } catch (error) { db.exec('ROLLBACK TO credit; RELEASE credit'); throw error; } };
      const refund = (amount: number) => { const id = randomUUID(); db.prepare("INSERT INTO refunds(id,payment_id,invoice_id,order_id,day_id,method,destination,amount_paise,reason,created_at,actor_id) VALUES (?,?,?,?,?,'cash','cash-in-hand',?,'TEST',?,?)").run(id, paid, invoice, order.orderId, dayId, amount, at, actor); return id; };
      const event = (id: string, version: number, state: string) => db.prepare("INSERT INTO refund_events(refund_id,version,state,day_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,'{}')").run(id, version, state, dayId, at, actor);
      assert.throws(() => credit(1001), /exceed the invoice/); credit(300, 1); assert.throws(() => credit(701), /exceed the invoice/); assert.throws(() => credit(1, 2), /exceed the billed quantity/); credit(200, 1);
      assert.throws(() => pay(db, 1), /exceed the invoice/, 'credits lower what may be paid: 1000 - 500 is less than the 600 received');
      assert.throws(() => refund(601), /exceed the payment/); assert.throws(() => refund(0), /CHECK/); const r = refund(400); assert.throws(() => event(r, 1, 'approved'), /in order/); event(r, 1, 'requested'); assert.throws(() => refund(201), /exceed the payment/);
      assert.throws(() => paymentEvent(db, paid, 2, 'reversed'), /refund/i); assert.throws(() => event(r, 2, 'completed'), /in order/); event(r, 2, 'approved'); assert.throws(() => event(r, 3, 'executing'), /in order/, 'cash is never sent'); event(r, 3, 'failed'); event(r, 4, 'completed'); assert.throws(() => event(r, 5, 'completed'), /in order/); assert.throws(() => event(r, 5, 'withdrawn'), /in order/);
      const more = pay(db, 300); paymentEvent(db, more, 1, 'confirmed'); assert.throws(() => pay(db, 1), /exceed the invoice/, '500 credited, 600 received and 400 returned leaves room for 300');
      const w = refund(200); event(w, 1, 'requested'); event(w, 2, 'withdrawn'); event(refund(200), 1, 'requested');
    } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
