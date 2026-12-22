import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate, openDatabase } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { kitchenFixture } from './helpers/kitchen-fixture.js';

const rows = (db: ReturnType<typeof openDatabase>, sql: string) => db.prepare(sql).all().map(row => JSON.stringify(row));

test('migration 13 widens printable documents for bills without losing kitchen documents, links, order or protections', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-invoice-migration-')), path = join(dir, 'test.sqlite');
  try {
    const f = kitchenFixture(path, 12, '2026-10-25T10:00:00.000Z');
    const order = f.create(), ticket = f.op('dispatch', f.base(order.orderId)) as { ticketId: string };
    const before = { documents: rows(f.db, 'SELECT * FROM kitchen_documents ORDER BY ordinal'), jobs: rows(f.db, 'SELECT * FROM print_jobs ORDER BY ordinal'), revisions: rows(f.db, 'SELECT * FROM print_revisions ORDER BY job_id,version') };
    assert(before.documents.length >= 1 && before.jobs.length >= 1);
    f.db.close();
    const db = openDatabase(path);
    try {
      migrate(db, 'test');
      assert.equal(Number(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v), migrations.at(-1)!.version);
      assert.deepEqual(rows(db, 'SELECT * FROM kitchen_documents ORDER BY ordinal'), before.documents);
      assert.deepEqual(rows(db, 'SELECT * FROM print_jobs ORDER BY ordinal'), before.jobs);
      assert.deepEqual(rows(db, 'SELECT * FROM print_revisions ORDER BY job_id,version'), before.revisions);
      assert.equal(db.prepare('PRAGMA foreign_keys').get()!.foreign_keys, 1, 'record-link enforcement is back on');
      assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
      assert.equal(db.prepare('PRAGMA integrity_check').get()!.integrity_check, 'ok');
      assert.throws(() => db.prepare("UPDATE kitchen_documents SET reference='x' WHERE id=?").run(ticket.ticketId), /immutable/);
      assert.throws(() => db.prepare('DELETE FROM kitchen_documents WHERE id=?').run(ticket.ticketId), /retained/);
      assert.throws(() => db.prepare("INSERT INTO print_jobs(id,document_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,'{}')").run(randomUUID(), randomUUID(), '2026-10-25T10:00:00.000Z', f.owner.staff.id), /FOREIGN KEY/);
      const actor = f.owner.staff.id, highest = Number(db.prepare('SELECT MAX(ordinal) n FROM kitchen_documents').get()!.n);
      db.prepare("INSERT INTO kitchen_documents(id,kind,order_id,reference,created_at,actor_id,payload_json) VALUES (?,'draft-bill',?,?,?,?,'{}')").run(randomUUID(), order.orderId, 'DRAFT/TEST', '2026-10-25T10:00:00.000Z', actor);
      assert.equal(Number(db.prepare("SELECT ordinal FROM kitchen_documents WHERE reference='DRAFT/TEST'").get()!.ordinal), highest + 1, 'document order continues');
      assert.throws(() => db.prepare("INSERT INTO kitchen_documents(id,kind,reference,created_at,actor_id,payload_json) VALUES (?,'receipt-other','R',?,?,'{}')").run(randomUUID(), '2026-10-25T10:00:00.000Z', actor), /CHECK/);
      assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('invoices','invoice_allocations') ORDER BY name").all().map(r => r.name), ['invoice_allocations', 'invoices']);
    } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a failed rebuild migration rolls back completely and turns record-link enforcement back on', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-invoice-migration-')), path = join(dir, 'test.sqlite');
  try {
    const f = kitchenFixture(path, 12, '2026-10-25T10:00:00.000Z'); f.op('dispatch', f.base(f.create().orderId)); f.db.close();
    const db = openDatabase(path);
    try {
      const broken = [...migrations.filter(m => m.version <= 12), { version: 13, name: 'broken_rebuild', rebuild: true, sql: 'CREATE TABLE kitchen_documents_v13 (id TEXT); DROP TABLE kitchen_documents; SELECT missing_column FROM kitchen_documents_v13;' }];
      assert.throws(() => migrate(db, 'test', broken));
      assert.equal(db.prepare('PRAGMA foreign_keys').get()!.foreign_keys, 1);
      assert.equal(Number(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v), 12);
      assert(Number(db.prepare('SELECT COUNT(*) n FROM kitchen_documents').get()!.n) >= 1, 'the original table is still there');
      assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='kitchen_documents_v13'").get(), undefined);
      // A rebuild that would leave links pointing nowhere is refused, not committed.
      const dangling = [...migrations.filter(m => m.version <= 12), { version: 13, name: 'dangling_rebuild', rebuild: true, sql: 'DELETE FROM kitchen_acknowledgements WHERE 0; DROP TRIGGER kitchen_documents_no_delete; DELETE FROM kitchen_documents;' }];
      assert.throws(() => migrate(db, 'test', dangling), /record links/);
      assert(Number(db.prepare('SELECT COUNT(*) n FROM kitchen_documents').get()!.n) >= 1);
      assert.equal(db.prepare('PRAGMA foreign_keys').get()!.foreign_keys, 1);
    } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
