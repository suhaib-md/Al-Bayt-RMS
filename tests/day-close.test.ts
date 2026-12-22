import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { closeBinding } from '../src/shared/day-close-contracts.js';
import { settingsSchema } from '../src/shared/settings-contracts.js';
import { dayCloseOutcome } from '../src/server/day-close.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

const code = (expected: string) => (error: unknown) => { assert.equal((error as { code?: string }).code, expected, String((error as Error).message)); return true; };

test('a cash difference needs an explanation and the owner only when it is outside the limit', () => {
  const f = dayCloseFixture(':memory:', undefined, { variance: 5000 }); f.settled();
  assert.equal(f.check(43050 - 5000).varianceNeedsApproval, false); assert.equal(f.check(43050 + 5000).varianceNeedsApproval, false); assert.equal(f.check(43050 + 5001).varianceNeedsApproval, true); assert.equal(f.check(43050 - 5001).needsApproval, true);
  assert.throws(() => f.close(37000), code('REASON_REQUIRED')); assert.throws(() => f.close(37000, { varianceReason: 'TEST short' }), code('APPROVAL_REQUIRED'));
  const p = f.closePayload(37000, { varianceReason: 'TEST short' }); assert.equal(p.binding.amountPaise, 6050); assert.throws(() => f.act('close', { ...p.payload, countedPaise: 36000 }, f.owner, undefined, f.grant(p.binding)), code('PREVIEW_CONFLICT'));
  const done = f.close(37000, { varianceReason: 'TEST short' }, true), record = f.closed(done.closeId); assert.equal(done.variancePaise, -6050); assert.deepEqual(record.cash, { expectedPaise: 43050, countedPaise: 37000, variancePaise: -6050 }); assert.equal(record.snapshot.varianceReason, 'TEST short'); assert.equal(record.approvedBy, 'TEST KOT Owner');
  const g = dayCloseFixture(':memory:', undefined, { variance: 5000 }); const within = g.close(4000); assert.equal(g.closed(within.closeId).approvedBy, null); assert.equal(g.closed(within.closeId).cash!.variancePaise, 4000);
  const unset = dayCloseFixture(':memory:', undefined, { variance: null }); assert.equal(unset.check(1).varianceNeedsApproval, true); assert(unset.check().pending.some(x => /cash difference/i.test(x))); unset.close(0);
});

test('closing is recorded once; a retry, a second device or a late payment cannot create another or change it', () => {
  const f = dayCloseFixture(); f.settled(); const { payload } = f.closePayload(43050), key = randomUUID(), first = f.act('close', payload, f.owner, key); assert.deepEqual(f.act('close', payload, f.owner, key), first);
  assert.throws(() => f.act('close', payload), code('DAY_CONFLICT')); assert.equal(f.rows('business_day_closes'), 1); assert.equal(f.rows('backup_runs'), 1); assert.equal(f.day().active, null);
  assert.deepEqual(dayCloseOutcome(f.db, f.config, f.owner.sessionToken, key, f.ctx), first); assert.equal(dayCloseOutcome(f.db, f.config, f.owner.sessionToken, randomUUID(), f.ctx), null);
  const g = dayCloseFixture(); g.settled(); const stale = g.closePayload(43050).payload; g.settled(); assert.throws(() => g.act('close', stale), code('PREVIEW_CONFLICT'), 'a payment arrived after the count'); assert(g.day().active);
  const upi = dayCloseFixture(':memory:', undefined, { carry: true }), a = upi.invoice(); upi.send(a.orderId); const before = upi.closePayload(0).payload; upi.confirm(upi.upi(a.invoiceId, 43050).paymentId); assert.throws(() => upi.act('close', before), code('PREVIEW_CONFLICT'), 'totals changed even though the cash did not');
});

test('a failed save leaves the day open with nothing half written', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }); f.create(1); f.db.exec("CREATE TRIGGER test_break BEFORE INSERT ON backup_runs BEGIN SELECT RAISE(ABORT,'TEST disk'); END");
  assert.throws(() => f.closeCarrying(), /TEST disk/); assert(f.day().active); for (const table of ['business_day_closes', 'business_day_close_items', 'backup_runs']) assert.equal(f.rows(table), 0); f.db.exec('DROP TRIGGER test_break'); f.closeCarrying(); assert.equal(f.day().active, null);
});

test('only an explicit opening starts the next day, and never for a date before the last close', () => {
  const f = dayCloseFixture(); f.create(1); assert.throws(() => f.openDay(0), code('DAY_ALREADY_OPEN')); const g = dayCloseFixture(); g.settled(); g.closeExact(); const v = g.day(); assert.equal(v.active, null); assert.equal(v.canOpen, true); assert.equal(v.lastClose!.cash!.countedPaise, 43050); assert.equal(v.earliestTradingDate, '2026-10-25');
  const open = g.invoice; assert.throws(() => open(), code('DAY_CONFLICT')); assert.throws(() => g.openDay(0, undefined, '2026-10-24'), code('INVALID_TRADING_DATE'));
  const again = g.openDay(43050); assert.equal(again.tradingDate, '2026-10-25', 'a day closed too early can be followed by another for the same date'); assert.equal(again.version, 2); assert.match(g.create(1).reference, /-20261025-2-000001$/); assert.equal(g.check().totals.invoicedPaise, 0);
});

test('who may close follows the setting, and an operator sees cash only for a close of their own', () => {
  const f = dayCloseFixture(), operator = f.staff('operator'), kitchen = f.staff('kitchen'); assert.throws(() => f.check(0, null, operator), code('FORBIDDEN')); assert.equal(f.day(operator).canClose, false); assert.throws(() => f.check(0, null, kitchen), code('FORBIDDEN'));
  const mine = f.close(0); assert.equal(f.closes(operator).closes[0].cash, null); assert.equal(f.day(operator).lastClose!.cash, null); assert.throws(() => f.closed(mine.closeId, operator), code('FORBIDDEN')); assert.throws(() => f.closes(kitchen), code('FORBIDDEN'));
  const g = dayCloseFixture(':memory:', undefined, { operatorCloses: true }), counter = g.staff('operator'); assert.equal(g.day(counter).canClose, true); const theirs = g.close(0, {}, false, counter); assert.equal(g.closed(theirs.closeId, counter).cash!.variancePaise, 0); assert.equal(g.closed(theirs.closeId, counter).closedBy, 'TEST operator');
  Object.assign(g.config, { environment: 'production' }); assert.throws(() => g.act('close', {}), code('ACTIVATION_REQUIRED')); assert.throws(() => g.act('cash-movement', {}), code('ACTIVATION_REQUIRED'));
});

test('the database keeps closes for good and lets a day end only through one', () => {
  const f = dayCloseFixture(':memory:', undefined, { carry: true }); f.create(1); assert.throws(() => f.db.exec('DELETE FROM active_business_day'), /close/i); assert.throws(() => f.db.exec('UPDATE active_business_day SET day_id=day_id'), /close/i); f.closeCarrying(); assert.equal(f.rows('active_business_day'), 0);
  for (const table of ['business_day_closes', 'business_day_close_items']) { assert.throws(() => f.db.exec(`DELETE FROM ${table}`), /retained/); assert.throws(() => f.db.exec(`UPDATE ${table} SET rowid=rowid`), /immutable/); }
  assert.throws(() => f.db.prepare("INSERT INTO active_business_day VALUES ('main',?)").run(f.dayId), /closed/i, 'a closed day cannot be made active again');
  assert.throws(() => f.db.exec("INSERT INTO business_day_closes SELECT NULL,'second',day_id,closed_at,actor_id,approver_id,backup_run_id,expected_paise,counted_paise,payload_json FROM business_day_closes"), /UNIQUE/);
  const audit = f.db.prepare("SELECT details_json FROM audit_events WHERE action='business-day.closed'").all(); assert.equal(audit.length, 1); assert.match(String(audit[0].details_json), /TEST finish tomorrow/);
});

test('new settings are optional, restrictive when unset and validated', () => {
  const f = dayCloseFixture(), s = structuredClone(f.settings) as unknown as { day: Record<string, unknown>; limits: Record<string, unknown> }; assert(settingsSchema.safeParse(s).success);
  s.day.cashMovementApprovalPaise = -1; assert(!settingsSchema.safeParse(s).success); s.day.cashMovementApprovalPaise = null; s.limits.businessDayCloser = 'kitchen'; assert(!settingsSchema.safeParse(s).success);
  const p = f.check(5); assert.equal(closeBinding(p, 'TEST a', null).amountPaise, 5); assert(closeBinding(p, 'x'.repeat(200), 'y'.repeat(200)).reason.length <= 500);
});
