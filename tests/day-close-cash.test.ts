import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { movementBinding } from '../src/shared/day-close-contracts.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };
type Fixture = ReturnType<typeof dayCloseFixture>;
/** Closes the fixture's empty first day and opens the next one with a float. */
function secondDay(f: Fixture, float = 50000) { f.close(0); f.openDay(float, '2026-10-26T10:00:00.000Z'); }

test('F12: the drawer is float + cash + paid in - completed refunds - paid out, to the paisa', () => {
  const f = dayCloseFixture(); secondDay(f);
  const a = f.invoice(), cash = f.cash(a.invoiceId, 18900, 20000); assert.equal(cash.changePaise, 1100);
  f.upi(a.invoiceId, 5000); // awaiting verification: no cash
  f.move('paid-in', 5000); f.move('paid-out', 3000);
  const back = f.request(cash.paymentId, 2000, 'cash-in-hand', { reopensBalance: true }); f.approveRefund(back.refundId); f.complete(back.refundId);
  const failed = f.request(cash.paymentId, 700, 'cash-in-hand', { reopensBalance: true }); f.approveRefund(failed.refundId); f.fail(failed.refundId);
  const p = f.check(68000);
  assert.deepEqual(p.drawer, { openingFloatPaise: 50000, collectedPaise: 18900, earlierDayPaise: 0, paidInPaise: 5000, paidOutPaise: 3000, refundedPaise: 2000, expectedPaise: 68900 });
  assert.equal(p.variancePaise, -900); assert.equal(p.varianceNeedsApproval, true); assert.equal(f.check(69000).variancePaise, 100); assert.equal(f.check(68900).varianceNeedsApproval, false); assert.equal(f.check().variancePaise, null);
});

test('cash paid in and out changes the drawer and never sales or payments', () => {
  const f = dayCloseFixture(); secondDay(f); f.settled(); const before = f.review().totals;
  f.move('paid-in', 10000); const out = f.move('paid-out', 2500, { category: 'bank-deposit', reason: 'TEST to the bank' });
  assert.deepEqual(f.review().totals, before); const v = f.cashView(); assert.equal(v.drawer!.expectedPaise, 50000 + 43050 + 10000 - 2500);
  const row = v.movements.find(m => m.id === out.movementId)!; assert.deepEqual([row.kind, row.category, row.amountPaise, row.reason, row.by, row.approvedBy, row.correctsId], ['paid-out', 'bank-deposit', 2500, 'TEST to the bank', 'TEST KOT Owner', 'TEST KOT Owner', null]);
  assert.equal(f.check().totals.invoicedPaise, 43050);
});

test('movements above the limit, or any while no limit is set, need an approval for that exact movement', () => {
  const f = dayCloseFixture(); const input = f.movement('paid-in', 100);
  assert.throws(() => f.act('cash-movement', input), code('APPROVAL_REQUIRED'), 'no limit agreed yet');
  assert.throws(() => f.act('cash-movement', f.movement('paid-in', 101), f.owner, undefined, f.grant(movementBinding(input))), code('APPROVAL_REQUIRED'), 'approved for another amount');
  assert.throws(() => f.act('cash-movement', { ...input, category: 'other-in' }, f.owner, undefined, f.grant(movementBinding(input))), code('APPROVAL_REQUIRED'), 'approved for another purpose');
  assert.equal(f.rows('cash_movements'), 0);
  const g = dayCloseFixture(':memory:', undefined, { movementLimit: 20000 }), operator = g.staff('operator');
  g.act('cash-movement', g.movement('paid-in', 20000), operator); assert.throws(() => g.act('cash-movement', g.movement('paid-in', 20001), operator), code('APPROVAL_REQUIRED')); assert.throws(() => g.act('cash-movement', g.movement('paid-in', 20001)), code('APPROVAL_REQUIRED'), 'the owner approves larger amounts too');
  assert.equal(g.cashView(operator).movements[0].approvedBy, null); assert.equal(g.cashView(operator).drawer, null, 'an operator who may not close does not see the expected cash'); assert.equal(g.cashView(operator).approvalLimitPaise, 20000);
  assert.throws(() => g.cashView(g.staff('kitchen')), code('FORBIDDEN'));
});

test('a movement is recorded once, for the open day only, and never takes out more than the drawer holds', () => {
  const f = dayCloseFixture(':memory:', undefined, { movementLimit: 1_000_000 }), key = randomUUID(), input = f.movement('paid-in', 5000);
  const first = f.act('cash-movement', input, f.owner, key), again = f.act('cash-movement', input, f.owner, key); assert.deepEqual(again, first); assert.equal(f.rows('cash_movements'), 1);
  assert.throws(() => f.act('cash-movement', { ...input, amountPaise: 6000 }, f.owner, key), code('IDEMPOTENCY_CONFLICT'));
  assert.throws(() => f.act('cash-movement', f.movement('paid-out', 5001)), code('EXCEEDS_DRAWER')); f.act('cash-movement', f.movement('paid-out', 5000)); assert.equal(f.check().drawer.expectedPaise, 0);
  assert.throws(() => f.act('cash-movement', { ...input, dayId: randomUUID() }), code('DAY_CONFLICT'));
  for (const bad of [{ amountPaise: 0 }, { amountPaise: -1 }, { amountPaise: 1.5 }, { category: 'supplies' }, { category: 'constructor' }, { reason: '  ' }, { confirmed: false }, { extra: 1 }]) assert.throws(() => f.act('cash-movement', { ...input, ...bad }), code('INVALID_REQUEST'));
  f.closeExact(); assert.throws(() => f.act('cash-movement', input), code('DAY_REQUIRED'));
  assert.deepEqual(f.act('cash-movement', input, f.owner, key), first, 'a late retry still returns the recorded movement');
});

test('a wrong movement is cancelled by one linked, approved correction while its day is open', () => {
  const f = dayCloseFixture(); f.move('paid-in', 9000); const wrong = f.move('paid-out', 3000);
  assert.throws(() => f.act('correct-cash-movement', { movementId: wrong.movementId, reason: 'TEST wrong', confirmed: true }), code('APPROVAL_REQUIRED'));
  const fixed = f.undo(wrong.movementId), v = f.cashView(); assert.equal(v.movements.length, 3); assert.equal(v.drawer!.expectedPaise, 9000); assert.equal(v.drawer!.paidOutPaise, 0);
  assert.equal(v.movements.find(m => m.id === wrong.movementId)!.correctedById, fixed.movementId); assert.equal(v.movements.find(m => m.id === fixed.movementId)!.correctsId, wrong.movementId);
  assert.throws(() => f.undo(wrong.movementId), code('ALREADY_CORRECTED')); assert.throws(() => f.undo(fixed.movementId), code('ALREADY_CORRECTED'), 'a correction is not itself corrected'); assert.throws(() => f.act('correct-cash-movement', { movementId: randomUUID(), reason: 'TEST wrong', confirmed: true }), code('NOT_FOUND'));
  const late = f.move('paid-in', 100); f.closeExact(); f.openDay(9100, '2026-10-26T10:00:00.000Z');
  assert.throws(() => f.undo(late.movementId), code('DAY_CLOSED'), 'that count already includes it'); assert.equal(f.check().drawer.expectedPaise, 9100);
  for (const sql of ['DELETE FROM cash_movements', 'UPDATE cash_movements SET amount_paise=1']) assert.throws(() => f.db.exec(sql), /retained|immutable/);
});

test('correcting an earlier day\'s cash entry does not change today\'s drawer', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }), a = f.settled(), b = f.invoice(); f.send(b.orderId); const app = f.upi(b.invoiceId, 43050); f.confirm(app.paymentId); f.closeExact(); f.openDay(43050, '2026-10-26T10:00:00.000Z');
  // Yesterday's 430.50 was really 400.00, and yesterday's UPI was really cash. Both were in yesterday's count.
  const smaller = f.reverse(a.paymentId, { method: 'cash', amountPaise: 40000, tenderedPaise: 40000 }); f.reverse(app.paymentId, { method: 'cash', amountPaise: 43050, tenderedPaise: 43050 });
  let d = f.check().drawer; assert.equal(d.collectedPaise, 40000); assert.equal(d.earlierDayPaise, 40000); assert.equal(d.expectedPaise, 43050); assert.equal(f.review().totals!.cashPaise, 40000);
  // Correcting the replacement is still a correction to yesterday; new money taken today counts.
  f.reverse(smaller.replacementId!, null); f.cash(a.invoiceId, 43050); d = f.check().drawer; assert.equal(d.earlierDayPaise, 0); assert.equal(d.collectedPaise, 43050); assert.equal(d.expectedPaise, 86100);
  const c = f.invoice(), wrong = f.cash(c.invoiceId, 43050); f.reverse(wrong.paymentId, { method: 'cash', amountPaise: 1000, tenderedPaise: 1000 }); assert.equal(f.check().drawer.expectedPaise, 87100, 'a mistake made and corrected today counts today');
});

test('a day that runs past midnight stays one day until somebody closes it', () => {
  const f = dayCloseFixture(':memory:', '2026-10-25T17:00:00.000Z'); f.settled(); f.setClock('2026-10-25T20:30:00.000Z'); f.relogin(); const late = f.settled(1); f.move('paid-out', 1050);
  const p = f.check(63524); assert.equal(p.tradingDate, '2026-10-25'); assert.equal(p.drawer.expectedPaise, 43050 + late.amount - 1050); assert.equal(p.totals.invoices, 2); assert.equal(f.day().active!.tradingDate, '2026-10-25');
  const done = f.closeExact(); assert.equal(done.tradingDate, '2026-10-25'); assert.equal(f.closed(done.closeId).closedAt, '2026-10-25T20:30:00.000Z');
});
