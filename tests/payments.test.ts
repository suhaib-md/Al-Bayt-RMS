import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { previewSession, tableGridVersion } from '../src/server/table-sessions.js';
import { previewOrderCancellation } from '../src/server/orders.js';
import { listInvoices, readInvoice } from '../src/server/invoicing.js';
import { paymentOperation, paymentOutcome } from '../src/server/payments.js';
import { readSettings } from '../src/server/settings.js';
import { equalShares } from '../src/shared/money.js';
import { drawerBinding, reversalBinding } from '../src/shared/payment-contracts.js';
import { paymentsFixture } from './helpers/payments-fixture.js';

const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
type Fixture = ReturnType<typeof paymentsFixture>;
const count = (f: Fixture, table: string, where = '1=1') => Number(f.db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${where}`).get()!.n);
const balance = (f: Fixture, orderId: string) => f.detail(orderId).dependencies.invoices.map(i => i.balancePaise);

test('cash: tender less change is the collection, the invoice settles, and a repeat posts nothing (F08)', () => {
  const f = paymentsFixture(), order = f.invoice(), key = randomUUID();
  const payload = { invoiceId: order.invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, tenderedPaise: 50000, received: true };
  const paid = f.run('cash', payload, f.owner, key);
  assert.equal(paid.kind, 'payment'); if (paid.kind !== 'payment') return;
  assert.deepEqual([paid.state, paid.amountPaise, paid.changePaise, paid.balancePaise, paid.drawer], ['confirmed', 43050, 6950, 0, 'none']);
  assert.deepEqual(f.run('cash', payload, f.owner, key), paid); assert.equal(count(f, 'payments'), 1); assert.equal(count(f, 'payment_events'), 1);
  const view = f.view(order.invoiceId), record = view.payments[0];
  assert.deepEqual([view.confirmedPaise, view.pendingPaise, view.balancePaise, view.availablePaise], [43050, 0, 0, 0]);
  assert.deepEqual([record.tenderedPaise, record.changePaise, record.recordedBy, record.confirmedBy, record.state], [50000, 6950, 'TEST KOT Owner', 'TEST KOT Owner', 'confirmed']);
  assert.deepEqual(balance(f, order.orderId), [0]); assert.deepEqual(f.detail(order.orderId).dependencies.payments, [paid.paymentId]);
  assert.equal(f.review().totals!.cashPaise, 43050, 'change is not counted as a collection'); assert.equal(f.review().totals!.invoicedPaise, 43050);
  assert.throws(() => f.run('cash', { ...payload, amountPaise: 1, tenderedPaise: 1 }, f.owner, key), code('IDEMPOTENCY_CONFLICT'));
  assert.deepEqual(paymentOutcome(f.db, f.config, f.owner.sessionToken, key, f.ctx), paid);
  assert.equal(count(f, 'audit_events', "action='payment.cash'"), 1);
});

test('cash: short tender, unconfirmed receipt, excess amounts and stale views are refused without a record', () => {
  const f = paymentsFixture(), { invoiceId } = f.invoice(), base = { invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, tenderedPaise: 43050, received: true };
  assert.throws(() => f.run('cash', { ...base, tenderedPaise: 43049 }), code('INSUFFICIENT_TENDER'));
  assert.throws(() => f.run('cash', { ...base, received: false }), code('INVALID_REQUEST'));
  assert.throws(() => f.run('cash', { ...base, amountPaise: 0 }), code('INVALID_REQUEST'));
  assert.throws(() => f.run('cash', { ...base, amountPaise: 100.5 }), code('INVALID_REQUEST'));
  assert.throws(() => f.run('cash', { ...base, amountPaise: 43051, tenderedPaise: 50000 }), code('EXCEEDS_BALANCE'));
  assert.throws(() => f.run('cash', { ...base, invoiceId: randomUUID() }), code('NOT_FOUND'));
  assert.equal(count(f, 'payments'), 0);
  f.cash(invoiceId, 10000);
  assert.throws(() => f.run('cash', { ...base, amountPaise: 10000, tenderedPaise: 10000 }), code('VERSION_CONFLICT'), 'a second device must see the new balance first');
  f.cash(invoiceId, 33050);
  assert.throws(() => f.cash(invoiceId, 1), code('EXCEEDS_BALANCE'));
  assert.equal(count(f, 'payments'), 2);
});

test('UPI: pending does not settle or count as collected; verification records who, when and where (F09)', () => {
  const f = paymentsFixture(), order = f.invoice(), id = order.invoiceId;
  f.cash(id, 13050); const pending = f.upi(id, 30000, 'test 1234 5678 9012');
  assert.deepEqual([pending.state, pending.balancePaise], ['pending', 30000]);
  let view = f.view(id); assert.deepEqual([view.confirmedPaise, view.pendingPaise, view.balancePaise, view.availablePaise], [13050, 30000, 30000, 0]);
  assert.equal(f.find(pending.paymentId).reference, 'TEST123456789012'); assert.equal(f.find(pending.paymentId).confirmedAt, null);
  assert.deepEqual(balance(f, order.orderId), [30000]); assert.equal(f.detail(order.orderId).dependencies.pendingPayments, 1);
  assert.deepEqual([f.review().totals!.upiPaise, f.review().totals!.pendingPaise], [0, 30000]); assert.equal(f.review().pending.length, 1);
  assert.throws(() => f.cash(id, 1), code('EXCEEDS_BALANCE'), 'an amount awaiting verification cannot also be taken in cash');
  assert.throws(() => f.confirm(pending.paymentId, { verified: false }), code('INVALID_REQUEST'));
  assert.throws(() => f.confirm(pending.paymentId, { channel: 'customer-screenshot' }), code('INVALID_REQUEST'));
  f.setClock('2026-10-25T10:05:00.000Z'); const payload = f.confirmPayload(pending.paymentId, { note: 'TEST seen in the merchant app' }), key = randomUUID();
  const done = f.run('confirm', payload, f.owner, key); assert.deepEqual(f.run('confirm', payload, f.owner, key), done);
  view = f.view(id); assert.deepEqual([view.confirmedPaise, view.pendingPaise, view.balancePaise], [43050, 0, 0]);
  const record = f.find(pending.paymentId); assert.deepEqual([record.state, record.confirmedAt, record.confirmedBy, record.channel, record.version], ['confirmed', '2026-10-25T10:05:00.000Z', 'TEST KOT Owner', 'merchant-app', 2]);
  assert.equal(f.detail(order.orderId).dependencies.pendingPayments, 0); assert.equal(f.review().totals!.upiPaise, 30000);
  assert.throws(() => f.confirm(pending.paymentId), code('PAYMENT_NOT_PENDING')); assert.equal(count(f, 'payment_events'), 3);
});

test('UPI verification is the owner’s until the owner lets operators verify; kitchen staff have no payment access', () => {
  const f = paymentsFixture(), operator = f.staff('operator'), kitchen = f.staff('kitchen'), { invoiceId } = f.invoice();
  const pending = f.upi(invoiceId, 43050, 'TESTREF001', operator);
  assert.equal(f.view(invoiceId, operator).canVerifyUpi, false); assert.throws(() => f.confirm(pending.paymentId, {}, operator), code('FORBIDDEN'));
  assert.throws(() => f.view(invoiceId, kitchen), code('FORBIDDEN')); assert.throws(() => f.cash(invoiceId, 1, 1, kitchen), code('FORBIDDEN')); assert.throws(() => f.review(kitchen), code('FORBIDDEN'));
  assert.equal(f.review(operator).totals, null, 'takings are shown only to accounts with reports access');
  assert.equal(f.confirm(pending.paymentId).state, 'confirmed');
  const open = paymentsFixture(':memory:', undefined, { upiVerifier: 'operator' }), staff = open.staff('operator');
  const order = open.dineIn(), [id] = open.invoices(order.orderId), entry = open.upi(id, 43050, 'TESTREF001', staff);
  assert.equal(open.view(id, staff).canVerifyUpi, true); assert.equal(open.confirm(entry.paymentId, {}, staff).state, 'confirmed');
});

test('a pending UPI entry can be marked not received; it stays on record and frees the balance', () => {
  const f = paymentsFixture(), { orderId, invoiceId } = f.invoice(), pending = f.upi(invoiceId, 43050);
  assert.throws(() => f.run('reject', { paymentId: pending.paymentId, expectedVersion: 1, reason: 'x', confirmed: true }), code('INVALID_REQUEST'));
  f.run('reject', { paymentId: pending.paymentId, expectedVersion: 1, reason: 'TEST not in the merchant app', confirmed: true });
  assert.equal(f.find(pending.paymentId).state, 'rejected'); assert.equal(f.view(invoiceId).availablePaise, 43050); assert.equal(f.detail(orderId).dependencies.pendingPayments, 0);
  assert.throws(() => f.confirm(pending.paymentId), code('PAYMENT_NOT_PENDING'));
  assert.equal(f.cash(invoiceId, 43050).balancePaise, 0); assert.equal(f.view(invoiceId).payments.length, 2);
  assert.throws(() => f.run('reject', { paymentId: f.view(invoiceId).payments[1].id, expectedVersion: 1, reason: 'TEST cash', confirmed: true }), code('PAYMENT_NOT_PENDING'));
});

test('a reused reference is flagged, needs a reviewed owner approval to confirm, and leaves a resolved exception', () => {
  const f = paymentsFixture(), one = f.invoice(), two = f.invoice();
  const first = f.upi(one.invoiceId, 43050, 'UTR 5566'); f.confirm(first.paymentId);
  const second = f.upi(two.invoiceId, 43050, 'utr5566');
  assert.deepEqual(f.find(second.paymentId).referenceUses.map(u => [u.paymentId, u.state]), [[first.paymentId, 'confirmed']]);
  const [open] = f.review().exceptions; assert.deepEqual([open.kind, open.state, open.paymentId], ['reused-reference', 'open', second.paymentId]);
  assert.throws(() => f.confirm(second.paymentId), code('DUPLICATE_REFERENCE_REVIEW'));
  assert.throws(() => f.confirm(second.paymentId, { reuseReview: 'TEST two separate credits' }), code('APPROVAL_REQUIRED'));
  assert.throws(() => f.confirm(second.paymentId, { reuseReview: 'TEST two separate credits' }, f.owner, f.approveReuse(second.paymentId, 'TEST other reason')), code('APPROVAL_REQUIRED'));
  assert.throws(() => f.run('resolve', { exceptionId: open.id, expectedVersion: 1, note: 'TEST skip the review' }), code('PAYMENT_REVIEW_REQUIRED'), 'the payment itself must be decided');
  assert.equal(f.view(two.invoiceId).balancePaise, 43050);
  f.confirm(second.paymentId, { reuseReview: 'TEST two separate credits' }, f.owner, f.approveReuse(second.paymentId, 'TEST two separate credits'));
  assert.equal(f.view(two.invoiceId).balancePaise, 0); assert.equal(f.review().exceptions.length, 0);
  assert.equal(f.review().resolved[0].history.at(-1)!.note, 'TEST two separate credits');
  const audit = f.db.prepare("SELECT approver_id,details_json FROM audit_events WHERE action='payment.confirm' ORDER BY rowid DESC LIMIT 1").get()!; assert.equal(audit.approver_id, f.owner.staff.id); assert.match(String(audit.details_json), /payment\.reference-reuse/);
});

test('a reference first typed at verification is checked for reuse too, and a rejected duplicate closes its review', () => {
  const f = paymentsFixture(), one = f.invoice(), two = f.invoice();
  f.confirm(f.upi(one.invoiceId, 43050).paymentId, { reference: 'UTR7788' }); assert.equal(f.view(one.invoiceId).payments[0].reference, 'UTR7788');
  const second = f.upi(two.invoiceId, 43050); assert.throws(() => f.confirm(second.paymentId, { reference: 'utr 7788' }), code('DUPLICATE_REFERENCE_REVIEW'));
  assert.equal(f.review().exceptions.length, 0, 'a refused verification stores nothing');
  const third = f.upi(f.invoice().invoiceId, 43050, 'UTR7788'); assert.throws(() => f.confirm(third.paymentId, { reference: 'UTR9999' }), code('REFERENCE_MISMATCH'));
  f.run('reject', { paymentId: third.paymentId, expectedVersion: 1, reason: 'TEST same transfer shown twice', confirmed: true });
  assert.equal(f.review().exceptions.length, 0); assert.equal(f.review().resolved[0].history.at(-1)!.note, 'TEST same transfer shown twice');
});

test('mixed methods and equal shares settle exactly, with the extra paise taken first (F10)', () => {
  for (const people of [2, 3, 7, 100]) {
    const f = paymentsFixture(), { invoiceId } = f.invoice(), planned = equalShares(43050, people), taken: number[] = [];
    for (let left = people; left > 0; left--) { const [share] = equalShares(f.view(invoiceId).availablePaise, left); taken.push(share); if (left % 2) f.cash(invoiceId, share); else f.confirm(f.upi(invoiceId, share, `SHARE${left}00`).paymentId); }
    assert.deepEqual(taken, planned); assert.equal(taken.reduce((a, b) => a + b, 0), 43050); assert.equal(f.view(invoiceId).balancePaise, 0);
  }
});

test('split bills settle separately and an underpaid one is never shown as paid (AT-09)', () => {
  const f = paymentsFixture(), order = f.create(2), line = f.detail(order.orderId).order.lines[0].id;
  const ids = f.invoices(order.orderId, { split: [{ id: 'a', lines: [{ lineId: line, quantity: 1 }] }, { id: 'b', lines: [{ lineId: line, quantity: 1 }] }] });
  const due = ids.map(id => f.view(id).balancePaise); assert.equal(due[0] + due[1], 43050); f.cash(ids[0], due[0]); f.cash(ids[1], due[1] - 1);
  const list = (status: string) => listInvoices(f.db, f.config, f.owner.sessionToken, { before: undefined, query: null, status }, f.ctx).invoices.map(i => i.id);
  assert.deepEqual(balance(f, order.orderId), [0, 1]); assert.deepEqual(list('paid'), [ids[0]]); assert.deepEqual(list('outstanding'), [ids[1]]); assert.deepEqual(list('pending'), []);
  const paid = readInvoice(f.db, f.config, f.owner.sessionToken, ids[0], f.ctx), short = readInvoice(f.db, f.config, f.owner.sessionToken, ids[1], f.ctx);
  assert.deepEqual([paid.settlement, short.settlement], ['paid', 'part-paid']); assert.deepEqual(f.view(ids[0]).siblings.map(s => [s.id, s.balancePaise]), [[ids[0], 0], [ids[1], 1]]);
  f.upi(ids[1], 1); assert.deepEqual(list('pending'), [ids[1]]); assert.deepEqual(list('paid'), [ids[0]]);
  assert.throws(() => list('nonsense'), code('INVALID_REQUEST'));
});

test('a mistaken payment is reversed with fresh approval and linked to its replacement; the original never changes', () => {
  const f = paymentsFixture(), { orderId, invoiceId } = f.invoice(), wrong = f.cash(invoiceId, 43050, 50000), original = JSON.stringify(f.db.prepare('SELECT * FROM payments WHERE id=?').get(wrong.paymentId));
  const replacement = { method: 'upi' as const, amountPaise: 43050, reference: 'UTR4455' }, payload = f.reversePayload(wrong.paymentId, replacement);
  assert.throws(() => f.run('reverse', payload), code('APPROVAL_REQUIRED'));
  assert.throws(() => f.run('reverse', payload, f.owner, undefined, f.grant(reversalBinding(f.find(wrong.paymentId), 'TEST wrong entry', { ...replacement, amountPaise: 40000 }))), code('APPROVAL_REQUIRED'), 'approval covers the exact replacement');
  assert.throws(() => f.run('reverse', { ...payload, entryMistake: false }), code('INVALID_REQUEST'), 'returning money is a refund, not a reversal');
  assert.equal(f.find(wrong.paymentId).state, 'confirmed');
  const done = f.reverse(wrong.paymentId, replacement); assert.deepEqual([done.state, done.balancePaise], ['reversed', 43050]);
  assert.equal(JSON.stringify(f.db.prepare('SELECT * FROM payments WHERE id=?').get(wrong.paymentId)), original);
  const [old, next] = f.view(invoiceId).payments; assert.deepEqual([old.state, old.replacedById, next.replacesId, next.state, next.id], ['reversed', next.id, old.id, 'pending', done.replacementId]);
  assert.equal(old.history.at(-1)!.note, 'TEST wrong entry'); assert.equal(old.history.at(-1)!.approver, 'TEST KOT Owner');
  assert.deepEqual([f.review().totals!.cashPaise, f.review().totals!.pendingPaise], [0, 43050]); assert.deepEqual(balance(f, orderId), [43050]);
  assert.throws(() => f.reverse(wrong.paymentId), code('PAYMENT_NOT_CONFIRMED')); assert.throws(() => f.reverse(next.id), code('PAYMENT_NOT_CONFIRMED'));
  f.confirm(next.id); assert.equal(f.view(invoiceId).balancePaise, 0);
  // Correcting a UPI amount keeps the same transfer reference without a false duplicate warning.
  const corrected = f.reverse(next.id, { method: 'upi', amountPaise: 40000, reference: 'UTR4455' }); assert.deepEqual(f.find(corrected.replacementId!).referenceUses, []); assert.equal(f.review().exceptions.length, 0);
});

test('a replacement that does not fit the balance rolls the whole correction back', () => {
  const f = paymentsFixture(), { invoiceId } = f.invoice(), a = f.cash(invoiceId, 20000); f.cash(invoiceId, 23050);
  assert.throws(() => f.reverse(a.paymentId, { method: 'cash', amountPaise: 20001, tenderedPaise: 20001 }), code('EXCEEDS_BALANCE'));
  assert.throws(() => f.reverse(a.paymentId, { method: 'cash', amountPaise: 20000, tenderedPaise: 100 }), code('INSUFFICIENT_TENDER'));
  assert.equal(f.find(a.paymentId).state, 'confirmed'); assert.equal(f.view(invoiceId).balancePaise, 0); assert.equal(count(f, 'approval_grants', 'consumed_at IS NOT NULL AND action=\'payment.reverse\''), 0);
});

test('payment tables refuse edits and deletions', () => {
  const f = paymentsFixture(':memory:', undefined, { cashDrawer: 'simulated' }), order = f.dineIn(), [id] = f.invoices(order.orderId); f.cash(id, 100); f.upi(id, 100, 'SAME1'); f.upi(id, 100, 'SAME1');
  for (const table of ['payments', 'payment_events', 'payment_exceptions', 'payment_exception_events', 'drawer_events']) {
    assert(count(f, table) > 0, table); assert.throws(() => f.db.prepare(`DELETE FROM ${table}`).run(), /retained/, table);
    assert.throws(() => f.db.prepare(`UPDATE ${table} SET created_at='2000-01-01T00:00:00.000Z'`).run(), /immutable/, table);
  }
});

test('prepaid takeaway keeps its kitchen work and a later addition gets its own bill (AT-11)', () => {
  const f = paymentsFixture(), order = f.create(); f.op('dispatch', f.base(order.orderId));
  const [first] = f.invoices(order.orderId), stored = readInvoice(f.db, f.config, f.owner.sessionToken, first, f.ctx).text, unresolved = f.detail(order.orderId).dependencies.unresolvedKitchen;
  f.cash(first, 43050); assert.equal(unresolved, 2); assert.equal(f.detail(order.orderId).dependencies.unresolvedKitchen, 2); assert.equal(f.detail(order.orderId).order.status, 'open');
  assert.deepEqual(f.view(first).completion, { ready: false, blockers: ['Kitchen work is not finished.'] });
  f.add(order.orderId, 1); const [second] = f.invoices(order.orderId);
  assert.notEqual(second, first); assert.equal(readInvoice(f.db, f.config, f.owner.sessionToken, first, f.ctx).text, stored); assert.deepEqual(balance(f, order.orderId), [0, 21526]);
  assert.deepEqual(f.view(second).completion.blockers, ['An invoice still has a balance to pay.', 'Kitchen work is not finished.']);
});

test('completion lists what is unbilled, unpaid, unverified or disputed from actual records', () => {
  const f = paymentsFixture(), order = f.create();
  const [id] = f.invoices(order.orderId); f.add(order.orderId, 1); const pending = f.upi(id, 43050, 'UTR1');
  assert.deepEqual(f.view(id).completion.blockers, ['Some items or charges are not on an invoice yet.', 'An invoice still has a balance to pay.', 'A UPI payment is waiting to be verified.', 'Kitchen work is not finished.']);
  f.confirm(pending.paymentId); f.run('report-difference', { difference: 'not-on-statement', paymentId: pending.paymentId, statementPaise: null, reference: null, note: 'TEST missing from the statement' });
  assert.deepEqual(f.view(id).completion.blockers, ['Some items or charges are not on an invoice yet.', 'A payment exception is still open.', 'Kitchen work is not finished.']);
});

test('payment never releases a table; release opens only on real balances, and a late correction still works', () => {
  const f = paymentsFixture(), order = f.dineIn(), [id] = f.invoices(order.orderId);
  const release = () => { const s = f.session(order.sessionId).session, sv = f.settingsVersion(); return { action: 'release' as const, sessionId: s.id, expectedSessionVersion: s.version, expectedGridVersion: tableGridVersion(f.db), expectedSettingsVersion: sv, expectedEffectiveSettingsVersion: sv }; };
  const blockers = () => previewSession(f.db, f.config, f.owner.sessionToken, f.owner.csrfToken, release(), f.ctx).blockers;
  const money = 'Payments, balances or refund obligations remain unresolved.';
  assert(blockers().includes(money)); const pending = f.upi(id, 43050); assert(blockers().includes(money)); assert.equal(f.session(order.sessionId).work.pendingPayments, 1);
  f.confirm(pending.paymentId); assert(!blockers().includes(money)); assert.equal(f.session(order.sessionId).session.status, 'open', 'a paid table stays occupied'); assert.equal(f.session(order.sessionId).work.balancePaise, 0);
  f.reverse(pending.paymentId); assert(blockers().includes(money)); assert.equal(f.session(order.sessionId).work.balancePaise, 43050);
});

test('an order with payments cannot be cancelled as if nothing was paid', () => {
  const f = paymentsFixture(), { orderId, invoiceId } = f.invoice(); f.cash(invoiceId, 43050);
  const preview = previewOrderCancellation(f.db, f.config, f.owner.sessionToken, f.owner.csrfToken, { operation: 'cancel', payload: { ...f.base(orderId), reason: 'TEST cancel' } }, f.ctx); assert(preview.blockers.length > 0);
});

test('statement differences keep their investigation history and never change the payment', () => {
  const f = paymentsFixture(), operator = f.staff('operator'), { invoiceId } = f.invoice(), paid = f.upi(invoiceId, 43050, 'UTR1'); f.confirm(paid.paymentId);
  const base = { difference: 'amount-differs', paymentId: paid.paymentId, statementPaise: 43000, reference: null, note: 'TEST statement shows 430.00' };
  assert.throws(() => f.run('report-difference', { ...base, paymentId: null }), code('INVALID_REQUEST')); assert.throws(() => f.run('report-difference', { ...base, statementPaise: null }), code('INVALID_REQUEST'));
  assert.throws(() => f.run('report-difference', { ...base, statementPaise: 43050 }), code('NO_DIFFERENCE')); assert.throws(() => f.run('report-difference', { ...base, paymentId: randomUUID() }), code('NOT_FOUND'));
  const result = f.run('report-difference', base, operator); assert.equal(result.kind, 'exception'); if (result.kind !== 'exception') return;
  f.run('investigate', { exceptionId: result.exceptionId, expectedVersion: 1, note: 'TEST asked the bank' }, operator);
  assert.throws(() => f.run('resolve', { exceptionId: result.exceptionId, expectedVersion: 2, note: 'TEST done' }, operator), code('FORBIDDEN'));
  assert.throws(() => f.run('resolve', { exceptionId: result.exceptionId, expectedVersion: 1, note: 'TEST done' }), code('VERSION_CONFLICT'));
  assert.equal(f.review().exceptions[0].state, 'investigating');
  f.run('resolve', { exceptionId: result.exceptionId, expectedVersion: 2, note: 'TEST bank corrected the statement' });
  const [closed] = f.review().resolved; assert.deepEqual(closed.history.map(h => h.state), ['open', 'investigating', 'resolved']); assert.deepEqual([closed.recordedPaise, closed.statementPaise, closed.invoiceNumber], [43050, 43000, f.view(invoiceId).invoice.number]);
  assert.throws(() => f.run('investigate', { exceptionId: closed.id, expectedVersion: 3, note: 'TEST again' }), code('EXCEPTION_RESOLVED'));
  assert.equal(f.find(paid.paymentId).amountPaise, 43050); assert.equal(f.view(invoiceId).balancePaise, 0);
  f.run('report-difference', { difference: 'not-recorded', paymentId: null, statementPaise: 9900, reference: 'UTR-EXTRA', note: 'TEST unknown credit' }); assert.equal(f.review().exceptions[0].reference, 'UTR-EXTRA');
  const cash = f.cash(f.invoice().invoiceId, 100); assert.throws(() => f.run('report-difference', { ...base, paymentId: cash.paymentId }), code('NOT_DIGITAL'), 'cash is not on a merchant statement');
});

test('the drawer opens once after confirmed cash, and opening it alone needs approval and a record', () => {
  const none = paymentsFixture(); assert.throws(() => none.run('open-drawer', { reason: 'TEST change', confirmed: true }, none.owner, undefined, none.grant(drawerBinding('TEST change'))), code('DRAWER_UNAVAILABLE'));
  const f = paymentsFixture(':memory:', undefined, { cashDrawer: 'simulated' }), order = f.dineIn(), [id] = f.invoices(order.orderId), key = randomUUID(), payload = { invoiceId: id, expectedPaymentVersion: 0, amountPaise: 43050, tenderedPaise: 43050, received: true };
  const paid = f.run('cash', payload, f.owner, key); f.run('cash', payload, f.owner, key); assert.equal(paid.kind === 'payment' && paid.drawer, 'simulated'); assert.equal(count(f, 'drawer_events'), 1);
  assert.throws(() => f.run('open-drawer', { reason: 'TEST change', confirmed: true }), code('APPROVAL_REQUIRED')); assert.equal(count(f, 'drawer_events'), 1);
  f.run('open-drawer', { reason: 'TEST change', confirmed: true }, f.owner, undefined, f.grant(drawerBinding('TEST change'))); assert.equal(count(f, 'drawer_events', 'payment_id IS NULL'), 1); assert.equal(count(f, 'audit_events', "action='payment.open-drawer'"), 1);
});

test('payments need an open business day and are refused in production', () => {
  const f = paymentsFixture(), { invoiceId } = f.invoice(); f.db.exec("DROP TRIGGER active_day_no_delete; DELETE FROM active_business_day"); assert.equal(f.view(invoiceId).dayOpen, false);
  assert.throws(() => f.cash(invoiceId, 100), code('DAY_REQUIRED')); assert.equal(f.review().totals, null);
  assert.throws(() => paymentOperation(f.db, { ...f.config, environment: 'production' }, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'cash', { payload: { invoiceId, expectedPaymentVersion: 0, amountPaise: 1, tenderedPaise: 1, received: true }, approvalToken: null }, f.ctx), code('ACTIVATION_REQUIRED'));
  assert.throws(() => f.run('nonsense', {}), code('NOT_FOUND'));
});

test('an interruption inside a payment leaves nothing behind, and records survive a restart (AT-17)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-payments-'));
  try {
    const f = paymentsFixture(join(dir, 'test.sqlite')), { orderId, invoiceId } = f.invoice(), key = randomUUID(), payload = { invoiceId, expectedPaymentVersion: 0, amountPaise: 43050, tenderedPaise: 43050, received: true };
    for (const table of ['payments', 'payment_events', 'order_dependency_revisions', 'audit_events', 'command_results']) {
      f.db.exec(`CREATE TEMP TRIGGER stop BEFORE INSERT ON main.${table} BEGIN SELECT RAISE(ABORT,'TEST crash'); END`); assert.throws(() => f.run('cash', payload, f.owner, key), /TEST crash/, table); f.db.exec('DROP TRIGGER stop');
      assert.equal(count(f, 'payments') + count(f, 'payment_events'), 0, table); assert.deepEqual(balance(f, orderId), [43050], table);
    }
    assert.equal(paymentOutcome(f.db, f.config, f.owner.sessionToken, key, f.ctx), null);
    const done = f.run('cash', payload, f.owner, key); assert.deepEqual(f.run('cash', payload, f.owner, key), done); assert.equal(count(f, 'payments'), 1); f.db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('settings saved before these options existed still read, and unset options stay restrictive', () => {
  const f = paymentsFixture(), saved = readSettings(f.db, f.config, f.owner.sessionToken, f.ctx).current!.settings; assert.equal(saved.limits.upiVerifier, undefined); assert.equal(saved.printing.cashDrawer, undefined);
  assert.equal(f.view(f.invoice().invoiceId).drawer, 'none');
});
