import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readInvoice } from '../src/server/invoicing.js';
import { correctionOutcome } from '../src/server/corrections.js';
import { settingsSchema } from '../src/shared/settings-contracts.js';
import type { KitchenResult } from '../src/shared/kitchen-contracts.js';
import { correctionsFixture } from './helpers/corrections-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };
const count = (f: ReturnType<typeof correctionsFixture>, table: string) => Number(f.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n);

test('a credit note has its own number, links the invoice and lines, keeps the invoice unchanged and never says money was returned', () => {
  const f = correctionsFixture(), a = f.invoice(), before = f.db.prepare('SELECT * FROM invoices').all();
  const document = f.db.prepare("SELECT payload_json FROM kitchen_documents WHERE kind='invoice'").get()!.payload_json;
  const request = f.items(a.invoiceId, 1), p = f.previewCredit(request); assert.equal(p.previewOnly, true); assert.equal(count(f, 'credit_notes'), 0);
  // INR 430.50 for two: 205.00 taxable and 5.12 of each 10.25 tax component for the first unit; the second returns the exact rest.
  assert.deepEqual(p.totals, { taxablePaise: 20500, taxPaise: 1024, unroundedPaise: 21524, roundingPaise: 0, totalPaise: 21524 });
  assert.deepEqual(p.after, { netInvoicePaise: 21526, balancePaise: 21526, refundDuePaise: 0 });
  const made = f.credit(request); assert.equal(made.number, 'TCN/2627/000001'); assert.equal(made.balancePaise, 21526);
  const second = f.credit(f.items(a.invoiceId, 1)); assert.equal(second.number, 'TCN/2627/000002'); assert.equal(second.totalPaise, 21526, 'full credit equals the invoice exactly'); assert.equal(second.balancePaise, 0);
  const view = f.corrections(a.invoiceId); assert.equal(view.netInvoicePaise, 0); assert.equal(view.credits.length, 2); assert.equal(view.credits[0].approvedBy, 'TEST KOT Owner'); assert.equal(view.credits[0].tradingDate, '2026-10-25');
  assert.equal(view.invoice.settlement, 'credited', 'a credited invoice is not called paid'); assert.equal(view.invoice.confirmedPaise, 0);
  const text = view.credits[0].text; for (const part of [/CREDIT NOTE/, /TEST - NOT FOR TRADING/, /TCN\/2627\/000001/, /Invoice: TEST\/2627\/000001/, /1 x TEST Chicken Biryani/, /CGST 2\.50%/, /not proof that\s+money\s+was\s+returned/i]) assert.match(text, part);
  assert.doesNotMatch(text, /refunded|paid back/i);
  assert.deepEqual(f.db.prepare('SELECT * FROM invoices').all(), before); assert.equal(f.db.prepare("SELECT payload_json FROM kitchen_documents WHERE kind='invoice'").get()!.payload_json, document);
  assert.equal(readInvoice(f.db, f.config, f.owner.sessionToken, a.invoiceId, f.ctx).payablePaise, 43050);
});

test('credits stop at the remaining quantity and value; an over-credit is refused as a whole', () => {
  const f = correctionsFixture(), a = f.invoice(), stale = f.issuePayload(f.items(a.invoiceId, 1)), staleGrant = f.grant(f.previewCredit(f.items(a.invoiceId, 1)).binding);
  f.credit(f.items(a.invoiceId, 1));
  assert.throws(() => f.correct('credit', stale, f.owner, undefined, staleGrant), code('VERSION_CONFLICT'), 'a second request prepared at the same time loses');
  assert.throws(() => f.previewCredit(f.items(a.invoiceId, 2)), code('CREDIT_LIMIT')); assert.equal(count(f, 'credit_notes'), 1);
  assert.throws(() => f.previewCredit(f.off(a.invoiceId, 21527)), code('CREDIT_LIMIT'));
  f.credit(f.off(a.invoiceId, 1526)); let v = f.corrections(a.invoiceId); assert.equal(v.netInvoicePaise, 20000); assert.equal(v.lines[0].remainingQuantity, 1); assert.equal(v.lines[0].remainingPaise, 20000);
  const last = f.credit(f.items(a.invoiceId, 1)); assert.equal(last.totalPaise, 20000, 'the last unit returns only what is left after the price reduction');
  v = f.corrections(a.invoiceId); assert.equal(v.credit.available, false); assert.throws(() => f.previewCredit({ ...f.off(a.invoiceId, 1) }), code('CREDIT_LIMIT'));
  assert.equal(Number(f.db.prepare('SELECT SUM(total_paise) n FROM credit_notes').get()!.n), 43050);
  // The database refuses even when the service is bypassed.
  assert.throws(() => f.db.prepare("INSERT INTO credit_notes SELECT NULL,'x','TCN/2627/000009',series,financial_year,9,invoice_id,order_id,day_id,document_id||'x',issued_at,actor_id,approver_id,1,reason,payload_json FROM credit_notes LIMIT 1").run(), /exceed the invoice/);
});

test('a price reduction splits tax as the original line did', () => {
  const f = correctionsFixture(), a = f.invoice(), p = f.previewCredit(f.off(a.invoiceId, 10500));
  assert.deepEqual(p.totals, { taxablePaise: 10000, taxPaise: 500, unroundedPaise: 10500, roundingPaise: 0, totalPaise: 10500 });
  assert.equal(p.lines[0].quantity, 0); assert.deepEqual(p.taxSummary.map(r => r.taxPaise), [250, 250]);
  assert.throws(() => f.previewCredit({ ...f.off(a.invoiceId, 10500), next: 'release' }), code('INVALID_REQUEST'), 'only whole items can return to the order');
});

test('crediting a rounded bill in full returns exactly what was billed', () => {
  const f = correctionsFixture(undefined, undefined, { change: s => { s.financial.rounding = 'nearest-rupee'; } }), a = f.invoice(1);
  const payable = f.corrections(a.invoiceId).netInvoicePaise; assert.equal(payable % 100, 0); assert.notEqual(payable, 21525);
  const p = f.previewCredit(f.all(a.invoiceId)); assert.equal(p.totals.totalPaise, payable); assert.equal(p.totals.unroundedPaise + p.totals.roundingPaise, payable); f.credit(f.all(a.invoiceId)); assert.equal(f.corrections(a.invoiceId).balancePaise, 0);
});

test('a credit needs fresh owner approval of exactly what was previewed', () => {
  const f = correctionsFixture(), a = f.invoice(), operator = f.staff('operator'), kitchen = f.staff('kitchen'), request = f.items(a.invoiceId, 1), payload = f.issuePayload(request);
  assert.throws(() => f.correct('credit', payload), code('APPROVAL_REQUIRED')); assert.throws(() => f.corrections(a.invoiceId, kitchen), code('FORBIDDEN'));
  const other = f.grant(f.previewCredit(f.items(a.invoiceId, 2)).binding); assert.throws(() => f.correct('credit', payload, f.owner, undefined, other), code('APPROVAL_REQUIRED'));
  assert.throws(() => f.correct('credit', { ...payload, next: 'release' }, f.owner, undefined, f.grant(f.previewCredit(request).binding)), code('PREVIEW_CONFLICT'));
  assert.throws(() => f.correct('credit', { ...payload, totalPaise: 1 }), code('INVALID_REQUEST'), 'amounts are never supplied');
  assert.equal(count(f, 'credit_notes'), 0); assert.throws(() => f.previewCredit(request, kitchen), code('FORBIDDEN')); assert.equal(f.previewCredit(request, operator).totals.totalPaise, 21524);
  const key = randomUUID(), done = f.credit(request, f.owner, key); assert.deepEqual(f.correct('credit', payload, f.owner, key, null), done, 'a repeated request returns the saved result');
  assert.deepEqual(correctionOutcome(f.db, f.config, f.owner.sessionToken, key, f.ctx), done); assert.equal(correctionOutcome(f.db, f.config, operator.sessionToken, key, f.ctx), null); assert.equal(count(f, 'credit_notes'), 1);
  const audit = f.db.prepare("SELECT json_extract(details_json,'$.reason') reason,approver_id FROM audit_events WHERE action='billing.credit'").get()!; assert.equal(audit.reason, 'TEST wrong item billed'); assert.equal(audit.approver_id, f.owner.staff.id);
});

test('credit notes wait for their own series, an open day and any unverified UPI', () => {
  const none = correctionsFixture(undefined, undefined, { creditPrefix: null }), a = none.invoice();
  assert.match(none.corrections(a.invoiceId).credit.reason!, /credit-note series/i); assert.throws(() => none.previewCredit(none.items(a.invoiceId, 1)), code('CREDIT_UNCONFIGURED'));
  const f = correctionsFixture(), b = f.invoice(), pending = f.upi(b.invoiceId, 43050); assert.throws(() => f.previewCredit(f.items(b.invoiceId, 1)), code('PAYMENT_PENDING')); f.confirm(pending.paymentId); assert.equal(f.credit(f.items(b.invoiceId, 1)).refundDuePaise, 21524);
  const settings = structuredClone(f.settings); settings.invoicing = { prefix: 'TEST', firstNumber: 1, yearStartMonth: 4, creditPrefix: 'TEST' }; assert.equal(settingsSchema.safeParse(settings).success, false, 'invoices and credit notes need different series');
});

test('a credit on a paid invoice leaves money owed back until a refund is completed', () => {
  const f = correctionsFixture(), a = f.invoice(), paid = f.cash(a.invoiceId, 43050); assert.equal(f.review().totals!.cashPaise, 43050);
  const made = f.credit(f.items(a.invoiceId, 1)); assert.equal(made.balancePaise, 0); assert.equal(made.refundDuePaise, 21524);
  const v = f.view(a.invoiceId); assert.equal(v.balancePaise, 0); assert.equal(v.confirmedPaise, 43050, 'a credit does not change what was received'); assert.equal(v.refundDuePaise, 21524); assert.equal(v.invoice.creditedPaise, 21524);
  assert.throws(() => f.cash(a.invoiceId, 1), code('EXCEEDS_BALANCE'));
  assert(v.completion.blockers.includes('A refund is still owed.')); assert.equal(f.detail(a.orderId).dependencies.refundPaise, 21524);
  assert.equal(f.review().refundsDue[0].duePaise, 21524, 'owed money stays listed even before anybody asks for the refund');
  const asked = f.request(paid.paymentId, 21524); assert.equal(asked.state, 'requested'); assert.equal(f.detail(a.orderId).dependencies.refundPaise, 21524); assert.equal(f.review().refundsDue.length, 0); assert.equal(f.review().refunds.length, 1);
  f.approveRefund(asked.refundId); const done = f.complete(asked.refundId); assert.equal(done.state, 'completed'); assert.equal(done.refundDuePaise, 0); assert.equal(done.balancePaise, 0);
  assert.equal(f.detail(a.orderId).dependencies.refundPaise, 0); assert.deepEqual(f.detail(a.orderId).dependencies.refunds, [asked.refundId]); assert.equal(f.detail(a.orderId).dependencies.adjustments.length, 1);
  const totals = f.review().totals!; assert.equal(totals.invoicedPaise, 43050); assert.equal(totals.creditedPaise, 21524); assert.equal(totals.cashPaise, 43050); assert.equal(totals.cashRefundedPaise, 21524); assert.equal(totals.upiRefundedPaise, 0);
});

test('credited items return to the order for a corrected bill, or stay with the customer free of charge', () => {
  const f = correctionsFixture(), a = f.invoice(), line = () => f.detail(a.orderId).order.lines[0]; assert.equal(line().allocatedQuantity, 2);
  f.credit(f.items(a.invoiceId, 1, 'release')); assert.equal(line().allocatedQuantity, 1); assert.equal(f.preview(a.orderId).calculation.totals.payablePaise, 21526);
  const [next] = f.invoices(a.orderId); assert.equal(line().allocatedQuantity, 2); assert.equal(f.corrections(next).netInvoicePaise, 21526); f.credit(f.items(next, 1)); assert.equal(line().allocatedQuantity, 2, 'final: nothing left to bill'); assert.throws(() => f.preview(a.orderId));
});

test('the credit that uses up a rounded invoice also returns its final rounding, up or down', () => {
  for (const [tie, payable, rounding] of [['half-up', 43100, 50], ['half-even', 43000, -50]] as const) {
    const f = correctionsFixture(':memory:', undefined, { change: settings => { settings.financial.rounding = 'nearest-rupee'; settings.financial.roundingTie = tie; } }), a = f.invoice(); assert.equal(f.corrections(a.invoiceId).netInvoicePaise, payable);
    assert.equal(f.credit(f.items(a.invoiceId, 1)).totalPaise, 21524, 'an earlier credit returns only its own items and tax');
    assert.deepEqual(f.previewCredit(f.items(a.invoiceId, 1)).totals, { taxablePaise: 20500, taxPaise: 1026, unroundedPaise: 21526, roundingPaise: rounding, totalPaise: 21526 + rounding }); f.credit(f.items(a.invoiceId, 1));
    const v = f.corrections(a.invoiceId); assert.equal(v.netInvoicePaise, 0); assert.equal(v.balancePaise, 0);
  }
});

test('an order charge returns to the order only with items to bill it with', () => {
  const f = correctionsFixture(), order = f.create(2, false, ['test-service']), [id] = f.invoices(order.orderId), v = f.corrections(id), charge = v.lines.find(l => l.lineId === 'charge:test-service')!, item = v.lines.find(l => l !== charge)!;
  const request = (lines: { lineId: string; quantity: number }[]) => ({ invoiceId: id, expectedLedgerVersion: v.ledgerVersion, selection: { kind: 'items' as const, lines }, next: 'release' as const, reason: 'TEST charge wrong' });
  assert.throws(() => f.previewCredit(request([{ lineId: charge.lineId, quantity: 1 }])), code('CHARGE_NEEDS_ITEMS'));
  f.credit(request([{ lineId: charge.lineId, quantity: 1 }, { lineId: item.lineId, quantity: 2 }])); const p = f.preview(order.orderId); assert.equal(p.calculation.lines.length, 2); assert.equal(p.calculation.totals.payablePaise, 43050 + 2100);
  assert.equal(f.corrections(f.invoices(order.orderId)[0]).netInvoicePaise, 45150);
});

test('AT-12: cancelling a cooked, billed and paid order needs the kitchen, the credit and the refund settled first', () => {
  const f = correctionsFixture(), { orderId, sessionId } = f.dineIn(), sent = f.op('dispatch', f.base(orderId)) as KitchenResult, [invoiceId] = f.invoices(orderId), paid = f.cash(invoiceId, 43050);
  const blocked = () => assert.throws(() => f.cancel(orderId), code('CANCELLATION_BLOCKED'));
  let p = f.cancelPreview(orderId); assert.deepEqual(p.disposition, { sentUnits: 2, billedUnits: 2, balancePaise: 0, receivedPaise: 43050, refundPaise: 0, pendingPayments: 0 }); blocked();
  assert(p.blockers.some(b => /INR 430\.50 was received for this order\. Credit the invoice and refund it first\./.test(b)), 'received money is named even before any credit exists');
  assert.throws(() => f.amend(orderId, sent.ticketId!, 2), /uninvoiced|conflict/i, 'credit first'); f.credit(f.all(invoiceId, 'release')); blocked();
  f.amend(orderId, sent.ticketId!, 2); p = f.cancelPreview(orderId); assert.deepEqual(p.disposition, { sentUnits: 0, billedUnits: 0, balancePaise: 0, receivedPaise: 43050, refundPaise: 43050, pendingPayments: 0 }); assert(p.blockers.some(b => /INR 430\.50 is still owed back/.test(b))); blocked();
  assert(f.session(sessionId).work.refundPaise === 43050);
  const r = f.request(paid.paymentId, 43050); blocked(); f.approveRefund(r.refundId); blocked(); f.fail(r.refundId); blocked(); f.complete(r.refundId);
  assert.deepEqual(f.cancelPreview(orderId).blockers, []); f.cancel(orderId); assert.equal(f.detail(orderId).order.status, 'cancelled');
  const work = f.session(sessionId).work; assert.equal(work.refundPaise + work.balancePaise + work.unresolvedKitchen + work.unbilledQuantity, 0);
  // Every history is still there, separately.
  assert.equal(count(f, 'invoices'), 1); assert.equal(count(f, 'credit_notes'), 1); assert.equal(f.refund(r.refundId).state, 'completed'); assert.equal(f.find(paid.paymentId).state, 'confirmed');
  const amendment = JSON.parse(String(f.db.prepare("SELECT payload_json FROM kitchen_documents WHERE kind='amendment'").get()!.payload_json)) as { items: { wasteReason: string }[] }; assert.equal(amendment.items[0].wasteReason, 'TEST cooked and thrown away');
});

test('an unpaid billed order can be cancelled once its invoice is credited, and an unsettled one cannot', () => {
  const f = correctionsFixture(), a = f.invoice(); assert.throws(() => f.cancel(a.orderId), code('CANCELLATION_BLOCKED')); f.credit(f.all(a.invoiceId, 'release')); f.cancel(a.orderId); assert.equal(f.detail(a.orderId).order.status, 'cancelled');
  assert.throws(() => f.cash(a.invoiceId, 1), code('EXCEEDS_BALANCE')); assert.throws(() => f.issue(a.orderId));
});

test('credits and refunds made after the day is closed count in the day they happen', () => {
  const f = correctionsFixture(), a = f.invoice(), paid = f.cash(a.invoiceId, 43050), old = f.dayId, at = '2027-04-02T10:00:00.000Z', next = randomUUID();
  f.db.exec("DROP TRIGGER active_day_no_delete; DELETE FROM active_business_day");
  assert.throws(() => f.request(paid.paymentId, 1, 'cash-in-hand', { reopensBalance: true }), code('DAY_REQUIRED')); assert.match(f.corrections(a.invoiceId).credit.reason!, /Open the business day/);
  const columns = f.db.prepare('PRAGMA table_info(business_days)').all().map(c => String(c.name)), row = { ...f.db.prepare('SELECT * FROM business_days WHERE id=?').get(old)!, id: next, version: 2, trading_date: '2027-04-02' } as Record<string, string | number | null>;
  f.db.prepare(`INSERT INTO business_days(${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`).run(...columns.map(c => row[c])); f.db.prepare("INSERT INTO active_business_day(location_id,day_id) VALUES ('main',?)").run(next);
  f.setClock(at); f.relogin(); const grantable = f.previewCredit(f.items(a.invoiceId, 1)).binding; assert.equal(grantable.amountPaise, 21524);
  const made = f.correct('credit', f.issuePayload(f.items(a.invoiceId, 1)), f.owner, undefined, f.grant(grantable)); assert.equal((made as { number: string }).number, 'TCN/2728/000001', 'the financial year follows the day it is issued');
  const t = f.review().totals!; assert.equal(t.invoicedPaise, 0); assert.equal(t.creditedPaise, 21524); assert.equal(t.cashPaise, 0); assert.equal(f.corrections(a.invoiceId).credits[0].tradingDate, '2027-04-02');
});

test('credit notes and refunds can only be added to, and production refuses them', () => {
  const f = correctionsFixture(), a = f.invoice(), paid = f.cash(a.invoiceId, 43050); f.credit(f.items(a.invoiceId, 1)); f.request(paid.paymentId, 21524);
  for (const table of ['credit_notes', 'credit_lines', 'refunds', 'refund_events']) { assert.throws(() => f.db.exec(`DELETE FROM ${table}`), /retained/); assert.throws(() => f.db.exec(`UPDATE ${table} SET rowid=rowid`), /immutable/); }
  assert.throws(() => f.db.exec("INSERT INTO refund_events(refund_id,version,state,day_id,created_at,actor_id,payload_json) SELECT refund_id,2,'completed',day_id,created_at,actor_id,payload_json FROM refund_events"), /in order/);
  Object.assign(f.config, { environment: 'production' }); assert.throws(() => f.correct('request-refund', {}), code('ACTIVATION_REQUIRED'));
});
