import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { currentSessionRoot, mutateSession, previewSession, tableGridVersion } from '../src/server/table-sessions.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };

/**
 * One TEST trading day worked out by hand. One biryani with egg is 205.00 + 2.5% + 2.5%:
 * 5.125 rounds to 5.13 twice, so one bills at 215.26 and two (410.00 + 10.25 + 10.25) at 430.50.
 */
test('M2: order, KOT, draft, invoice, cash and UPI, credit and refund, table, exceptions and close agree to the paisa', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true, change: s => { s.limits.tableReleaseException = 'owner'; } }), operator = f.staff('operator'); f.closeExact(); f.openDay(100_000, '2026-10-26T10:00:00.000Z');
  // A: takeaway, part cash with change given back, part verified UPI.
  const a = f.create(2); f.send(a.orderId); f.operation('print-draft', { orderId: a.orderId, expectedVersion: f.version(a.orderId), previewToken: f.preview(a.orderId).calculation.token, discount: null, split: null, confirmed: true }); assert.equal(f.rows('invoices'), 0, 'a draft is not a sale');
  const [invoiceA] = f.invoices(a.orderId); assert.equal(f.cash(invoiceA, 20_000, 50_000).changePaise, 30_000); f.confirm(f.upi(invoiceA, 23_050, 'TESTUPI0001').paymentId);
  // B: dine-in, paid before eating, then one more item whose UPI cannot be verified tonight.
  const b = f.dineIn(); f.send(b.orderId); const [first] = f.invoices(b.orderId); f.cash(first, 43_050); f.add(b.orderId, 1); f.send(b.orderId); const second = f.invoices(b.orderId).at(-1)!; assert.equal(f.view(second).balancePaise, 21_526); assert.equal(f.view(first).balancePaise, 0, 'the first invoice is not changed'); const waiting = f.upi(second, 21_526, 'TESTUPI0002');
  // C: one order split into two bills, paid separately.
  const c = f.create(2), line = f.detail(c.orderId).order.lines[0].id; f.send(c.orderId); const parts = f.invoices(c.orderId, { split: [{ id: 'a', lines: [{ lineId: line, quantity: 1 }] }, { id: 'b', lines: [{ lineId: line, quantity: 1 }] }] }), due = parts.map(id => f.view(id).balancePaise); assert.equal(due[0] + due[1], 43_050); parts.forEach((id, i) => f.cash(id, due[i]));
  // D: paid in cash, one item credited for good and refunded in cash.
  const d = f.settled(); f.credit(f.items(d.invoiceId, 1)); const refund = f.request(d.paymentId, 21_524); f.approveRefund(refund.refundId); f.complete(refund.refundId);
  f.move('paid-in', 10_000); f.move('paid-out', 5_000);

  const root = () => currentSessionRoot(f.db, b.sessionId), base = () => { const v = f.settingsVersion(); return { sessionId: root().id, expectedSessionVersion: root().version, expectedGridVersion: tableGridVersion(f.db), expectedSettingsVersion: v, expectedEffectiveSettingsVersion: v }; };
  const leave = (exception: boolean) => { const o = f.owner, p = previewSession(f.db, f.config, o.sessionToken, o.csrfToken, { action: 'release', ...base() }, f.ctx), reason = 'TEST guests left'; const approvalToken = exception ? f.grant({ action: 'table-session.release-exception', entityId: root().id, entityVersion: root().version + 1, reason, amountPaise: p.work.balancePaise + p.work.refundPaise }) : null; return mutateSession(f.db, f.config, o.sessionToken, o.csrfToken, randomUUID(), 'release', { payload: { ...base(), reason, previewToken: p.token, departed: true, cleared: true, confirmed: true, exception }, approvalToken }, f.ctx); };
  assert.throws(() => leave(false), code('UNRESOLVED_WORK'), 'an unpaid bill keeps the table');

  const p = f.check(232_600, operator.staff.id), t = p.totals;
  assert.deepEqual([t.orders, t.invoices, t.creditNotes, t.invoicedPaise, t.creditedPaise, t.cashPaise, t.upiPaise, t.pendingPaise, t.cashRefundedPaise, t.upiRefundedPaise], [4, 6, 1, 193_726, 21_524, 149_150, 23_050, 21_526, 21_524, 0]);
  assert.deepEqual(p.drawer, { openingFloatPaise: 100_000, collectedPaise: 149_150, earlierDayPaise: 0, paidInPaise: 10_000, paidOutPaise: 5_000, refundedPaise: 21_524, expectedPaise: 232_626 }); assert.equal(p.variancePaise, -26);
  assert.equal(t.invoicedPaise - t.creditedPaise, t.cashPaise - t.cashRefundedPaise + t.upiPaise - t.upiRefundedPaise + t.pendingPaise, 'net sales = money held + money still owed');
  assert.deepEqual(p.items.map(i => [i.kind, i.amountPaise]), [['order', 21_526], ['table', 0], ['upi', 21_526]]);
  assert.throws(() => f.close(232_600, { responsibleId: operator.staff.id, carryReason: 'TEST bank app offline', varianceReason: 'TEST coins' }), code('APPROVAL_REQUIRED'));
  const closed = f.close(232_600, { responsibleId: operator.staff.id, carryReason: 'TEST bank app offline', varianceReason: 'TEST coins' }, true), frozen = f.closed(closed.closeId).snapshot;

  f.openDay(232_600, '2026-10-27T10:00:00.000Z'); assert.deepEqual(f.day().carried.map(i => [i.kind, i.carriedFrom, i.responsible]), [['order', '2026-10-26', 'TEST operator'], ['table', '2026-10-26', 'TEST operator'], ['upi', '2026-10-26', 'TEST operator']]);
  f.confirm(waiting.paymentId); assert.deepEqual(f.day().carried.map(i => i.kind), ['table']); assert.equal(leave(true).status, 'closed', 'food handover is not recorded yet, so the owner confirms it'); assert.deepEqual(f.day().carried, []);
  const next = f.check(232_600); assert.equal(next.variancePaise, 0); assert.equal(next.totals.upiPaise, 21_526); assert.equal(next.totals.invoicedPaise, 0, 'yesterday\'s sale is not counted again'); assert.deepEqual(next.items, []); f.closeExact();
  assert.deepEqual(f.closed(closed.closeId).snapshot, frozen); assert.equal(f.rows('business_day_closes'), 3);
});
