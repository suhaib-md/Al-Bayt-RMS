import { randomUUID } from 'node:crypto';
import { login } from '../../src/server/auth.js';
import { importCatalogue } from '../../src/server/catalogue.js';
import { mutateOrder, readOrder } from '../../src/server/orders.js';
import { billingOperation, previewBill } from '../../src/server/invoicing.js';
import { sampleCatalogue } from '../../src/shared/catalogue-contracts.js';
import { emptyOrderMeta } from '../../src/shared/order-contracts.js';
import type { RestaurantSettings } from '../../src/shared/settings-contracts.js';
import type { BillingResult, Particulars } from '../../src/shared/billing-contracts.js';
import { kitchenCredential, kitchenFixture } from './kitchen-fixture.js';

/**
 * A TEST installation ready to bill: registered TEST 5% profile (2.5% + 2.5%) on the biryani, its extras and packaging,
 * a TEST identity and invoice series, and operator discount limits of 50.00 or 10%. Nothing here is client configuration.
 */
export function billsFixture(path = ':memory:', at = '2026-10-25T10:00:00.000Z', options: { invoicing?: boolean; registration?: 'registered' | 'unregistered' } = {}) {
  const f = kitchenFixture(path, Number.MAX_SAFE_INTEGER, at), registered = (options.registration ?? 'registered') === 'registered';
  const gst = { id: 'test-gst5', label: 'TEST GST 5%', components: [{ label: 'TEST CGST', rateBps: 250 }, { label: 'TEST SGST', rateBps: 250 }] };
  const settings: RestaurantSettings = {
    ...f.settings,
    identity: { name: 'TEST Al Bayt Kitchen', address: 'TEST 1 Market Road, Kochi', phone: '+910000000000', email: null, receiptText: 'TEST Thank you for dining with us', halalText: null },
    limits: { ...f.settings.limits, operatorDiscountPaise: 5000, operatorDiscountBps: 1000 },
    financial: registered ? { ...f.settings.financial, registration: 'registered', registrationNumber: 'TEST-REG-0001', profiles: [{ id: 'test-zero', label: 'TEST zero', components: [{ label: 'TEST zero', rateBps: 0 }] }, gst] } : f.settings.financial,
    ...(options.invoicing === false ? {} : { invoicing: { prefix: 'TEST', firstNumber: 1, yearStartMonth: 4 } }),
  };
  f.save(settings, 1);
  const catalogue = sampleCatalogue(), taxed = registered ? 'test-gst5' : 'test-zero';
  catalogue.items.forEach(item => { item.variants.forEach(v => { v.taxProfileId = item.id === 'test-biryani' ? taxed : 'test-zero'; }); item.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = item.id === 'test-biryani' ? taxed : 'test-zero'; })); });
  catalogue.charges.push({ id: 'test-service', name: 'TEST Order charge', scope: 'order', itemIds: [], pricePaise: 2000, taxProfileId: null, active: true }, { id: 'test-delivery', name: 'TEST Delivery charge', scope: 'order', itemIds: [], pricePaise: 3000, taxProfileId: null, active: true });
  catalogue.charges.forEach(c => { c.taxProfileId = taxed; });
  const reason = 'TEST billing menu';
  importCatalogue(f.db, f.config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), { catalogue, expectedVersion: 1, reason, approvalToken: f.grant({ action: 'catalogue.import', entityId: 'catalogue', entityVersion: 2, reason }) }, f.ctx);
  const dayId = String(f.db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get()!.day_id);
  // Helpers always write to the day that is open now, so a test can close this one and open the next.
  const today = () => String(f.db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get()?.day_id ?? dayId);
  // Later settings revisions (for example a credit-note series) keep these helpers usable.
  const settingsVersion = () => Number(f.db.prepare('SELECT MAX(version) v FROM settings_revisions').get()!.v);
  const selection = (quantity = 2, packaging = false) => ({ expectedVersion: 2, expectedSettingsVersion: settingsVersion(), itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity, optionIds: ['test-mild', 'test-egg'], chargeIds: packaging ? ['test-packaging'] : [], note: 'TEST note' });
  let owner = f.owner;
  // Reads use the owner's current session, so tests that move the clock past the idle lock can sign in again.
  const detail = (orderId: string) => readOrder(f.db, f.config, owner.sessionToken, orderId, undefined, f.ctx);
  const base = (orderId: string) => { const d = detail(orderId); return { orderId, expectedVersion: d.order.version, expectedSettingsVersion: d.settingsVersion, expectedSessionId: d.session?.id ?? null, expectedSessionVersion: d.session?.version ?? null, confirmed: true as const }; };
  const create = (quantity = 2, packaging = false, orderChargeIds: string[] = []) => mutateOrder(f.db, f.config, owner.sessionToken, owner.csrfToken, randomUUID(), 'create', { payload: { dayId: today(), expectedSettingsVersion: settingsVersion(), expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection: selection(quantity, packaging) }], orderChargeIds, expectedCatalogueVersion: 2, hold: false, confirmed: true }, approvalToken: null }, f.ctx);
  const add = (orderId: string, quantity = 1, orderChargeIds: string[] = []) => { const d = detail(orderId); return mutateOrder(f.db, f.config, owner.sessionToken, owner.csrfToken, randomUUID(), 'save', { payload: { ...base(orderId), meta: d.order.meta, additions: quantity ? [{ intentId: randomUUID(), selection: selection(quantity) }] : [], noteChanges: [], orderChargeIds, expectedCatalogueVersion: 2, hold: false, reason: 'TEST later addition', confirmed: true }, approvalToken: null }, f.ctx); };
  const version = (orderId: string) => detail(orderId).order.version;
  const preview = (orderId: string, extra: Record<string, unknown> = {}, actor = owner) => previewBill(f.db, f.config, actor.sessionToken, actor.csrfToken, { orderId, expectedVersion: version(orderId), discount: null, ...extra }, f.ctx);
  const operation = (op: 'issue' | 'print-draft' | 'duplicate', payload: unknown, actor = owner, key: string = randomUUID(), approvalToken: string | null = null): BillingResult => billingOperation(f.db, f.config, actor.sessionToken, actor.csrfToken, key, op, { payload, approvalToken }, f.ctx);
  const standard: Particulars = { type: 'standard', customerName: null };
  const issue = (orderId: string, extra: Record<string, unknown> = {}, actor = owner, key?: string, approvalToken: string | null = null) => {
    const p = preview(orderId, { discount: extra.discount ?? null, split: extra.split ?? null }, actor);
    return operation('issue', { orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: standard, print: true, confirmed: true, ...extra }, actor, key, approvalToken);
  };
  const relogin = () => { owner = login(f.db, f.config, { loginId: f.owner.staff.loginId, credential: kitchenCredential, deviceLabel: 'TEST billing' }, f.ctx); return owner; };
  return { ...f, settings, dayId, today, detail, base, create, add, version, preview, operation, issue, standard, relogin, get owner() { return owner; } };
}
