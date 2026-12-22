import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mutateOrder } from '../src/server/orders.js';
import { currentSessionRoot, mutateSession, tableGridVersion } from '../src/server/table-sessions.js';
import { emptyOrderMeta } from '../src/shared/order-contracts.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };
const kinds = (items: { kind: string }[]) => items.map(i => i.kind).sort();

test('the check before closing lists every kind of unfinished work once', () => {
  const f = dayCloseFixture(); f.settled(); assert.deepEqual(f.check().items, [], 'paid, sent work is not a blocker');
  const plain = f.create(2), part = f.invoice(), held = f.invoice(1), { orderId: dine } = f.dineIn(); f.cash(part.invoiceId, 3050); f.upi(part.invoiceId, 5000); f.send(held.orderId); const paid = f.cash(held.invoiceId, f.view(held.invoiceId).balancePaise);
  const sent = f.send(dine), job = sent.jobId!; f.failPrint(job, 'uncertain');
  f.run('report-difference', { difference: 'not-recorded', paymentId: null, statementPaise: 700, reference: 'TESTREF700', note: 'TEST unknown receipt' });
  f.credit(f.items(held.invoiceId, 1)); const p = f.check();
  assert.deepEqual(kinds(p.items), ['order', 'order', 'order', 'payment-exception', 'print', 'refund-due', 'table', 'upi']);
  const order = (id: string) => p.items.find(i => i.id === id)!;
  assert.match(order(plain.orderId).detail, /2 not sent/); assert.match(order(plain.orderId).detail, /2 not billed/); assert.match(order(part.orderId).detail, /INR 400\.00 to pay/); assert.equal(order(part.orderId).amountPaise, 40000); assert.doesNotMatch(order(dine).detail, /not sent/);
  assert.equal(p.items.find(i => i.kind === 'upi')!.amountPaise, 5000); assert.equal(p.items.find(i => i.kind === 'refund-due')!.amountPaise, paid.amountPaise); assert.equal(p.items.find(i => i.kind === 'table')!.reference, 'TEST Table A'); assert(p.items.every(i => i.carriedFrom === null));
  const asked = f.request(paid.paymentId, paid.amountPaise); assert.deepEqual(kinds(f.check().items).filter(k => k.startsWith('refund')), ['refund']); f.approveRefund(asked.refundId); f.complete(asked.refundId); assert(!kinds(f.check().items).some(k => k.startsWith('refund')));
  assert.equal(p.notices.sentOrders, 3); assert.equal(p.notices.backup.healthy, false); assert.match(p.notices.backup.detail, /No verified backup yet/);
});

test('an unsent item that was credited for good is not left as kitchen work', () => {
  const f = dayCloseFixture(), a = f.invoice(); f.credit(f.all(a.invoiceId)); assert.deepEqual(f.check().items, []);
  const b = f.invoice(); f.credit(f.all(b.invoiceId, 'release')); assert.match(f.check().items[0].detail, /2 not billed/, 'returned items still need billing or cancelling');
});

test('open work blocks the close for everyone unless the owner has allowed approved exceptions', () => {
  for (const carryForward of ['block', 'pending'] as const) {
    const f = dayCloseFixture(':memory:', undefined, { change: s => { s.day.carryForward = carryForward; } }); f.create(1); const p = f.check(0, f.owner.staff.id); assert.equal(p.blocked, true); assert.equal(p.pending.some(x => /carry/i.test(x)), carryForward === 'pending');
    assert.throws(() => f.close(0, { responsibleId: f.owner.staff.id, carryReason: 'TEST tomorrow' }, true), code('CLOSE_BLOCKED')); assert.equal(f.rows('business_day_closes'), 0); assert(f.day().active);
  }
});

test('an operator cannot carry unresolved work alone, and the approval fits only that exact close', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true, operatorCloses: true }), operator = f.staff('operator'), a = f.invoice(); f.send(a.orderId); f.upi(a.invoiceId, 43050); const owner = f.owner.staff.id;
  assert.throws(() => f.close(0, {}, false, operator), code('RESPONSIBLE_REQUIRED')); assert.throws(() => f.close(0, { responsibleId: owner }, false, operator), code('REASON_REQUIRED'));
  const extra = { responsibleId: owner, carryReason: 'TEST bank app offline' }; assert.throws(() => f.close(0, extra, false, operator), code('APPROVAL_REQUIRED'));
  // An approval for the owner's own request does not serve the operator's.
  const mine = f.closePayload(0, extra); assert.throws(() => f.act('close', mine.payload, operator, undefined, f.grant({ ...mine.binding, reason: 'TEST something else' })), code('APPROVAL_REQUIRED'));
  // More open work after the approval: the old preview no longer fits.
  const stale = f.closePayload(0, extra), grant = f.grant(stale.binding); f.create(1); assert.throws(() => f.act('close', stale.payload, f.owner, undefined, grant), code('PREVIEW_CONFLICT')); assert(f.day().active);
  assert.throws(() => f.check(0, f.staff('kitchen').staff.id), code('STAFF_UNAVAILABLE'), 'someone who cannot do the work cannot own it');
  const plain = dayCloseFixture(); assert.throws(() => plain.close(0, { responsibleId: plain.owner.staff.id, carryReason: 'TEST nothing' }, true), code('INVALID_REQUEST'), 'nothing to carry');
});

test('approved exceptions stay visible the next day until they are settled, and the snapshot does not change', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true, movementLimit: 1_000_000 }), a = f.invoice(), operator = f.staff('operator'); f.send(a.orderId); const app = f.upi(a.invoiceId, 43050); f.move('paid-in', 700);
  const done = f.closeCarrying(operator.staff.id, 'TEST bank app offline'); assert.equal(done.carried, 2); const saved = f.closed(done.closeId), stored = String(f.db.prepare('SELECT payload_json FROM business_day_closes').get()!.payload_json);
  assert.equal(saved.approvedBy, 'TEST KOT Owner'); assert.deepEqual(kinds(saved.items), ['order', 'upi']); assert(saved.items.every(i => i.open && i.responsible === 'TEST operator' && i.reason === 'TEST bank app offline'));
  f.openDay(700, '2026-10-26T10:00:00.000Z'); const v = f.day(); assert.equal(v.carried.length, 2); assert(v.carried.every(i => i.carriedFrom === '2026-10-25')); assert(f.check().items.every(i => i.carriedFrom === '2026-10-25'), 'the next close lists them again');
  assert.equal(f.day(f.signIn('test.kot-operator')).carried.length, 2, 'the person responsible sees them');
  f.confirm(app.paymentId); assert.deepEqual(f.day().carried, []); assert.deepEqual(f.check().items, []); assert.equal(f.check().totals.upiPaise, 43050, 'the money counts on the day it was verified');
  const later = f.closed(done.closeId); assert(later.items.every(i => !i.open && i.lastChange!.at === '2026-10-26T10:00:00.000Z')); assert.equal(later.stillOpen, 0); assert.deepEqual(later.snapshot, saved.snapshot); assert.equal(later.snapshot.totals.pendingPaise, 43050); assert.equal(String(f.db.prepare('SELECT payload_json FROM business_day_closes').get()!.payload_json), stored);
  f.closeExact(); assert.equal(f.closes().closes.length, 2);
});

test('work carried twice keeps its first date and its latest owner', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }), operator = f.staff('operator'); f.create(1); f.closeCarrying(); f.openDay(0, '2026-10-26T10:00:00.000Z'); f.closeCarrying(operator.staff.id, 'TEST again'); f.openDay(0, '2026-10-27T10:00:00.000Z');
  assert.deepEqual(f.day().carried.map(i => [i.carriedFrom, i.responsible, i.reason]), [['2026-10-25', 'TEST operator', 'TEST again']]);
});

test('a carried order can be added to, sent, billed and paid the next day under that day\'s sequence', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }), open = f.create(2), done = f.settled(); f.closeCarrying();
  assert.throws(() => f.add(open.orderId), code('DAY_CONFLICT'), 'nothing is accepted while no day is open'); f.openDay(43050, '2026-10-26T10:00:00.000Z');
  f.add(open.orderId, 1); const ticket = f.send(open.orderId); assert.match(ticket.reference!, /^TEST-KOT-20261026-2-000001$/); assert.equal(f.detail(open.orderId).order.tradingDate, '2026-10-25', 'the order keeps its own date');
  const invoiceId = f.invoices(open.orderId)[0], total = f.view(invoiceId).balancePaise; f.cash(invoiceId, total); const p = f.check(); assert.equal(p.totals.invoicedPaise, total); assert.equal(p.drawer.expectedPaise, 43050 + total); assert.deepEqual(p.items, []);
  assert.throws(() => f.add(done.orderId), code('DAY_CONFLICT'), 'a finished order of a closed day stays closed'); assert.match(f.create(1).reference, /^TEST-ORD-20261026-2-000001$/);
});

test('a later credit note reopens only its own order from a closed day', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }), a = f.settled(), b = f.settled(); f.closeExact(); f.openDay(86100, '2026-10-26T10:00:00.000Z');
  f.credit(f.all(a.invoiceId, 'release')); assert.deepEqual(kinds(f.check().items), ['order', 'refund-due']); f.add(a.orderId, 1); assert.throws(() => f.add(b.orderId), code('DAY_CONFLICT'));
});

test('a party still seated at close keeps its table and can order and ask for the bill the next day', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }), { orderId, sessionId } = f.dineIn(); f.send(orderId); const invoiceId = f.invoices(orderId)[0]; f.cash(invoiceId, 43050); assert.deepEqual(kinds(f.check().items), ['table']);
  f.closeCarrying(); f.openDay(43050, '2026-10-26T10:00:00.000Z');
  f.add(orderId, 1); assert.equal(f.detail(orderId).order.version > 1, true); const s = currentSessionRoot(f.db, sessionId);
  mutateOrder(f.db, f.config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'create', { payload: { dayId: f.today(), expectedSettingsVersion: f.settingsVersion(), expectedSessionId: sessionId, expectedSessionVersion: s.version, kind: 'dine-in', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection: { expectedVersion: 2, expectedSettingsVersion: f.settingsVersion(), itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 1, optionIds: ['test-mild', 'test-egg'], chargeIds: [], note: '' } }], orderChargeIds: [], expectedCatalogueVersion: 2, hold: false, confirmed: true }, approvalToken: null }, f.ctx);
  assert.deepEqual(kinds(f.check().items), ['order', 'order', 'table']);
  const v = f.settingsVersion();
  const bill = { sessionId, expectedSessionVersion: currentSessionRoot(f.db, sessionId).version, expectedGridVersion: tableGridVersion(f.db), expectedSettingsVersion: v, expectedEffectiveSettingsVersion: v, confirmed: true };
  assert.equal(mutateSession(f.db, f.config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'bill-request', { payload: bill, approvalToken: null }, f.ctx).status, 'open');
});
