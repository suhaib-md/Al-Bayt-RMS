import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { transaction } from '../src/server/db/database.js';
import { grantApproval } from '../src/server/auth.js';
import { authorizeDiscountInTransaction } from '../src/server/billing.js';
import { previewBill } from '../src/server/invoicing.js';
import { emptyOrderMeta } from '../src/shared/order-contracts.js';
import type { BillingPreview } from '../src/shared/billing-contracts.js';
import { kitchenCredential, kitchenFixture } from './helpers/kitchen-fixture.js';

const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
function setup() {
  const f = kitchenFixture(':memory:', Number.MAX_SAFE_INTEGER), order = f.create();
  const preview = (body: Record<string, unknown> = {}, actor = f.owner, csrf = actor.csrfToken): BillingPreview => previewBill(f.db, f.config, actor.sessionToken, csrf, { orderId: order.orderId, expectedVersion: f.detail(order.orderId).order.version, discount: null, ...body }, f.ctx);
  return { f, order, preview };
}

test('a saved order is calculated on the server from its own accepted snapshots', () => {
  const { f, order, preview } = setup(), result = preview();
  // Two Full portions at 180.00 with a 25.00 extra each; the TEST profile is unregistered and collects no tax.
  assert.deepEqual(result.calculation.totals, { grossPaise: 41000, discountPaise: 0, taxablePaise: 41000, taxPaise: 0, unroundedPaise: 41000, roundingPaise: 0, payablePaise: 41000 });
  assert.equal(result.previewOnly, true); assert.equal(result.orderId, order.orderId); assert.equal(result.calculation.origin, 'test');
  const line = result.calculation.lines[0];
  assert.deepEqual(line.parts.map(p => [p.kind, p.unitPaise, p.quantity, p.grossPaise]), [['item', 18000, 2, 36000], ['modifier', 0, 2, 0], ['modifier', 2500, 2, 5000]]);
  assert.equal(result.authority.requiresApproval, false); assert.equal(result.authority.binding, null);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action LIKE 'billing.%'").get()!.n, 0, 'a preview records nothing');
});

test('the browser cannot supply prices, rates or totals, and a stale or unknown order is refused', () => {
  const { f, order, preview } = setup();
  for (const extra of [{ unitPricePaise: 1 }, { taxRateBps: 0 }, { totals: { payablePaise: 1 } }, { lines: [] }]) assert.throws(() => preview(extra), code('INVALID_REQUEST'));
  assert.throws(() => preview({ discount: { kind: 'fixed', amountPaise: 100, reason: 'TEST', rateBps: 0 } }), code('INVALID_REQUEST'));
  assert.throws(() => preview({ discount: { kind: 'percent', basisPoints: 10001, reason: 'TEST discount' } }), code('INVALID_REQUEST'));
  assert.throws(() => preview({ expectedVersion: f.detail(order.orderId).order.version + 1 }), code('VERSION_CONFLICT'));
  assert.throws(() => preview({ orderId: randomUUID() }), code('NOT_FOUND'));
  assert.throws(() => preview({ discount: { kind: 'fixed', amountPaise: 41001, reason: 'TEST too much' } }), code('DISCOUNT_EXCEEDS_ELIGIBLE'));
});

test('billing preview needs billing access, a CSRF token and an unlocked session', () => {
  const { f, preview } = setup(), kitchen = f.staff('kitchen'), operator = f.staff('operator');
  assert.throws(() => preview({}, kitchen), code('FORBIDDEN'));
  assert.throws(() => preview({}, f.owner, 'wrong'), code('CSRF_REJECTED'));
  assert.equal(preview({}, operator).calculation.totals.payablePaise, 41000);
});

test('discount authority follows the saved operator limits, and pending limits need fresh approval for any discount', () => {
  const { f, preview } = setup(), operator = f.staff('operator');
  const pending = preview({ discount: { kind: 'fixed', amountPaise: 100, reason: 'TEST regular guest' } }, operator);
  assert.equal(pending.authority.requiresApproval, true); assert.match(pending.authority.reason, /limits are not set/);
  assert.deepEqual(pending.authority.binding, { action: 'billing.discount', entityId: `${pending.orderId}:${pending.calculation.token}`, entityVersion: pending.orderVersion, amountPaise: 100, reason: 'TEST regular guest' });
  f.save({ ...f.settings, limits: { ...f.settings.limits, operatorDiscountPaise: 5000, operatorDiscountBps: 1000 } }, 1);
  const within = preview({ discount: { kind: 'fixed', amountPaise: 4100, reason: 'TEST within limit' } }, operator);
  assert.equal(within.authority.requiresApproval, false); assert.equal(within.authority.binding, null); assert.equal(within.calculation.totals.payablePaise, 36900);
  assert.equal(preview({ discount: { kind: 'fixed', amountPaise: 4101, reason: 'TEST above percentage' } }, operator).authority.requiresApproval, true, '4101 is above 10% of 410.00');
  assert.equal(preview({ discount: { kind: 'percent', basisPoints: 1000, reason: 'TEST exactly ten percent' } }, operator).authority.requiresApproval, false);
  assert.equal(preview({ discount: { kind: 'percent', basisPoints: 1001, reason: 'TEST above ten percent' } }, operator).authority.requiresApproval, true);
  f.save({ ...f.settings, limits: { ...f.settings.limits, operatorDiscountPaise: 1000, operatorDiscountBps: null } }, 2);
  assert.equal(preview({ discount: { kind: 'fixed', amountPaise: 1000, reason: 'TEST at amount limit' } }).authority.requiresApproval, false);
  assert.equal(preview({ discount: { kind: 'fixed', amountPaise: 1001, reason: 'TEST above amount limit' } }).authority.requiresApproval, true, 'the owner is held to the same limit and approves freshly');
});

test('an approval authorises only the exact previewed discount on that order version, once', () => {
  const { f, order, preview } = setup();
  const first = preview({ discount: { kind: 'fixed', amountPaise: 2000, reason: 'TEST complaint' } });
  const grant = (binding: NonNullable<BillingPreview['authority']['binding']>) => grantApproval(f.db, f.config, f.owner, f.owner.staff.loginId, kitchenCredential, binding, f.ctx).approvalToken;
  const token = grant(first.authority.binding!);
  const authorize = (authority: BillingPreview['authority'], approvalToken: string | null) => transaction(f.db, () => authorizeDiscountInTransaction(f.db, f.owner.staff.id, authority, approvalToken, f.ctx));
  assert.throws(() => authorize(first.authority, null), code('APPROVAL_REQUIRED'));
  const other = preview({ discount: { kind: 'fixed', amountPaise: 2001, reason: 'TEST complaint' } });
  assert.throws(() => authorize(other.authority, token), code('APPROVAL_REQUIRED'), 'a different amount is not authorised');
  assert.equal(authorize(first.authority, token)!.approverId, f.owner.staff.id);
  assert.throws(() => authorize(first.authority, token), code('APPROVAL_REQUIRED'), 'an approval is used once');
  // After the order changes, a fresh preview binds the new version and the old approval no longer fits.
  const stale = grant(first.authority.binding!);
  const detail = f.detail(order.orderId);
  f.write('save', { ...f.base(order.orderId), meta: detail.order.meta, additions: [], noteChanges: [{ lineId: detail.order.lines[0].id, note: 'TEST changed note' }], orderChargeIds: [], expectedCatalogueVersion: 1, hold: false, reason: 'TEST change after approval', confirmed: true });
  const changed = preview({ discount: { kind: 'fixed', amountPaise: 2000, reason: 'TEST complaint' } });
  assert.notEqual(changed.orderVersion, first.orderVersion);
  assert.throws(() => authorize(changed.authority, stale), code('APPROVAL_REQUIRED'));
  assert.equal(authorize({ requiresApproval: false, reason: 'Within the operator discount limit.', binding: null }, null), null);
});

test('lines accepted under different tax or rounding settings are not combined silently', () => {
  const { f, order, preview } = setup();
  f.save({ ...f.settings, financial: { ...f.settings.financial, rounding: 'nearest-rupee' } }, 1);
  const detail = f.detail(order.orderId);
  f.write('save', { ...f.base(order.orderId), meta: { ...emptyOrderMeta(), ...detail.order.meta }, additions: [{ intentId: randomUUID(), selection: { ...f.addition(1).selection, expectedSettingsVersion: 2 } }], noteChanges: [], orderChargeIds: [], expectedCatalogueVersion: 1, hold: false, reason: 'TEST add under new rounding', confirmed: true });
  assert.throws(() => preview(), code('FINANCIAL_BASIS_CHANGED'));
});
