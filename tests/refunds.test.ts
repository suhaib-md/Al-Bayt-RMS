import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { listInvoices } from '../src/server/invoicing.js';
import { refundBinding, withdrawBinding } from '../src/shared/correction-contracts.js';
import { correctionsFixture } from './helpers/corrections-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };
const count = (f: ReturnType<typeof correctionsFixture>, table: string) => Number(f.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n);
const evidence = { channel: 'merchant-app', reference: 'TEST-RFND-0001' };

test('F11: a refund that fails returns nothing, stays actionable, and completes once', () => {
  const f = correctionsFixture(undefined, undefined, { cashDrawer: 'simulated' }), a = f.invoice(), paid = f.upi(a.invoiceId, 43050, 'TEST-UTR-77'); f.confirm(paid.paymentId);
  assert.throws(() => f.request(paid.paymentId, 13000, 'original-upi'), code('REFUND_REOPENS_BALANCE'), 'without a credit the invoice would be owed again, so that is acknowledged first');
  const r = f.request(paid.paymentId, 13000, 'original-upi', { reopensBalance: true }); f.approveRefund(r.refundId);
  assert.throws(() => f.complete(r.refundId, evidence), code('REFUND_STATE'), 'a UPI refund is started before it can be confirmed');
  f.start(r.refundId); assert.equal(f.refund(r.refundId).state, 'executing'); assert.equal(f.review().totals!.upiRefundedPaise, 0, 'started is not returned'); assert.throws(() => f.withdraw(r.refundId), code('REFUND_STATE'));
  const failed = f.fail(r.refundId, 'TEST app timed out'); assert.equal(failed.state, 'failed'); assert.equal(failed.balancePaise, 0);
  let v = f.corrections(a.invoiceId); assert.equal(v.netReceivedPaise, 43050); assert.equal(v.openRefundPaise, 13000); assert.equal(v.payments[0].refundablePaise, 30050); assert.equal(f.detail(a.orderId).dependencies.refundPaise, 13000); assert.equal(f.review().refunds[0].state, 'failed');
  f.start(r.refundId); assert.throws(() => f.complete(r.refundId, { channel: null }), code('EVIDENCE_REQUIRED')); assert.throws(() => f.complete(r.refundId, { channel: 'merchant-app', reference: null }), code('EVIDENCE_REQUIRED'));
  assert.throws(() => f.complete(r.refundId, { channel: 'merchant-app', reference: 'TEST-UTR-77' }), code('REFERENCE_USED'), 'the reference of the original payment is not proof of the refund');
  const key = randomUUID(), payload = f.step(r.refundId, { ...evidence, note: null }), done = f.correct('complete-refund', payload, f.owner, key); assert.deepEqual(f.correct('complete-refund', payload, f.owner, key), done);
  assert.throws(() => f.correct('complete-refund', payload), code('ALREADY_COMPLETED')); assert.throws(() => f.fail(r.refundId), code('ALREADY_COMPLETED'));
  v = f.corrections(a.invoiceId); assert.equal(v.netReceivedPaise, 30050); assert.equal(v.balancePaise, 13000, 'the customer owes it again unless the invoice is credited'); assert.equal(v.payments[0].refundablePaise, 30050); assert.equal(v.openRefundPaise, 0);
  const saved = f.refund(r.refundId); assert.equal(saved.failedAttempts, 1); assert.deepEqual(saved.history.map(e => e.state), ['requested', 'approved', 'executing', 'failed', 'executing', 'completed']); assert.equal(saved.history[3].note, 'TEST app timed out'); assert.equal(saved.reference, 'TEST-RFND-0001');
  assert.equal(f.review().totals!.upiRefundedPaise, 13000); assert.equal(count(f, 'drawer_events'), 0, 'UPI never opens the drawer');
  assert.equal(listInvoices(f.db, f.config, f.owner.sessionToken, { before: undefined, query: null, status: 'outstanding' }, f.ctx).invoices.length, 1);
});

test('one bank reference can prove only one refund', () => {
  const f = correctionsFixture(), a = f.invoice(), b = f.invoice(), run = (id: string) => { const p = f.upi(id, 43050); f.confirm(p.paymentId); const r = f.request(p.paymentId, 100, 'original-upi', { reopensBalance: true }); f.approveRefund(r.refundId); f.start(r.refundId); return r.refundId; };
  const x = run(a.invoiceId), y = run(b.invoiceId); f.complete(x, evidence); assert.throws(() => f.complete(y, { channel: 'bank-app', reference: 'test-rfnd-0001' }), code('REFERENCE_USED')); assert.equal(f.refund(y).state, 'executing');
});

test('refunds need approval of the exact request, and an approval works once', () => {
  const f = correctionsFixture(), operator = f.staff('operator'), a = f.invoice(), paid = f.cash(a.invoiceId, 43050), opts = { reopensBalance: true };
  const r = f.request(paid.paymentId, 5000, 'cash-in-hand', opts, operator), first = f.refund(r.refundId); assert.equal(first.requestedBy, 'TEST operator'); assert.equal(first.approvedBy, null);
  assert.throws(() => f.complete(r.refundId), code('REFUND_STATE')); assert.throws(() => f.correct('approve-refund', f.step(r.refundId)), code('APPROVAL_REQUIRED'));
  for (const wrong of [{ ...first, amountPaise: 4999 }, { ...first, destination: 'other-upi' as const }, { ...first, reason: 'TEST other reason' }, { ...first, id: randomUUID() }, { ...first, version: 2 }]) assert.throws(() => f.correct('approve-refund', f.step(r.refundId), f.owner, undefined, f.grant(refundBinding(wrong))), code('APPROVAL_REQUIRED'));
  const token = f.grant(refundBinding(first)); f.correct('approve-refund', f.step(r.refundId), f.owner, undefined, token); const approved = f.refund(r.refundId); assert.equal(approved.approvedBy, 'TEST KOT Owner'); assert.equal(approved.requestedBy, 'TEST operator');
  const again = f.request(paid.paymentId, 5000, 'cash-in-hand', opts); assert.throws(() => f.correct('approve-refund', f.step(again.refundId), f.owner, undefined, token), code('APPROVAL_REQUIRED'), 'a used approval cannot be replayed');
  assert.throws(() => f.complete(r.refundId, evidence), code('INVALID_REQUEST'), 'cash has no transfer reference'); assert.equal(f.complete(r.refundId, {}, operator).state, 'completed'); assert.equal(f.refund(r.refundId).completedBy, 'TEST operator');
});

test('refund requests together never exceed the payment', () => {
  const f = correctionsFixture(), a = f.invoice(), one = f.cash(a.invoiceId, 20000), two = f.cash(a.invoiceId, 23050), opts = { reopensBalance: true };
  const payload = f.requestPayload(one.paymentId, 15000, 'cash-in-hand', opts); const r = f.request(one.paymentId, 15000, 'cash-in-hand', opts);
  assert.throws(() => f.correct('request-refund', payload), code('VERSION_CONFLICT')); assert.throws(() => f.request(one.paymentId, 5001, 'cash-in-hand', opts), code('REFUND_LIMIT'));
  f.request(one.paymentId, 5000, 'cash-in-hand', opts); f.request(two.paymentId, 23050, 'cash-in-hand', opts); assert.throws(() => f.request(two.paymentId, 1, 'cash-in-hand', opts), code('REFUND_LIMIT'));
  assert.throws(() => f.db.prepare("INSERT INTO refunds(id,payment_id,invoice_id,order_id,day_id,method,destination,amount_paise,reason,created_at,actor_id) SELECT 'x',payment_id,invoice_id,order_id,day_id,method,destination,1,reason,created_at,actor_id FROM refunds LIMIT 1").run(), /exceed the payment/);
  assert.throws(() => f.reverse(one.paymentId), code('REFUND_LINKED'), 'a payment being refunded is not an entry mistake');
  f.withdraw(r.refundId); assert.equal(f.refund(r.refundId).state, 'withdrawn'); assert.equal(f.corrections(a.invoiceId).payments[0].refundablePaise, 15000);
  const pending = f.invoice(), upi = f.upi(pending.invoiceId, 43050); assert.throws(() => f.request(upi.paymentId, 100, 'original-upi', opts), code('PAYMENT_NOT_CONFIRMED')); assert.throws(() => f.request(two.paymentId, 100, 'original-upi', opts), code('INVALID_DESTINATION'));
});

test('withdrawing an approved refund needs the owner, and the money is still owed', () => {
  const f = correctionsFixture(), a = f.invoice(), paid = f.cash(a.invoiceId, 43050); f.credit(f.all(a.invoiceId)); const r = f.request(paid.paymentId, 43050); f.approveRefund(r.refundId);
  assert.throws(() => f.withdraw(r.refundId), code('APPROVAL_REQUIRED')); assert.throws(() => f.correct('withdraw-refund', f.step(r.refundId, { reason: 'TEST other' }), f.owner, undefined, f.grant(withdrawBinding(f.refund(r.refundId), 'TEST not needed'))), code('APPROVAL_REQUIRED'));
  f.withdraw(r.refundId, undefined, true); assert.equal(f.corrections(a.invoiceId).refundDuePaise, 43050); assert.equal(f.detail(a.orderId).dependencies.refundPaise, 43050); assert.equal(f.review().refundsDue.length, 1);
});

test('a cash refund that could not be handed over is retried and opens the drawer once', () => {
  const f = correctionsFixture(undefined, undefined, { cashDrawer: 'simulated' }), a = f.invoice(), paid = f.cash(a.invoiceId, 43050); f.credit(f.items(a.invoiceId, 1)); const opened = count(f, 'drawer_events');
  const r = f.request(paid.paymentId, 21524); f.approveRefund(r.refundId); assert.throws(() => f.start(r.refundId), code('REFUND_STATE'), 'cash is not sent'); f.fail(r.refundId, 'TEST customer had left'); assert.equal(count(f, 'drawer_events'), opened);
  const done = f.complete(r.refundId); assert.equal(done.drawer, 'simulated'); assert.equal(count(f, 'drawer_events'), opened + 1); assert.equal(Number(f.db.prepare("SELECT COUNT(*) n FROM refund_events WHERE state='completed'").get()!.n), 1);
});

test('only the allowed account confirms a UPI refund', () => {
  const f = correctionsFixture(), operator = f.staff('operator'), a = f.invoice(), paid = f.upi(a.invoiceId, 43050); f.confirm(paid.paymentId); const r = f.request(paid.paymentId, 100, 'original-upi', { reopensBalance: true }); f.approveRefund(r.refundId); f.start(r.refundId);
  assert.throws(() => f.complete(r.refundId, evidence, operator), code('FORBIDDEN')); assert.equal(f.corrections(a.invoiceId, operator).canVerifyUpi, false); f.complete(r.refundId, evidence);
});
