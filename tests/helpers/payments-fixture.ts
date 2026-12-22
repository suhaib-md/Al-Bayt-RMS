import { randomUUID } from 'node:crypto';
import { paymentOperation, paymentReview, readInvoicePayments } from '../../src/server/payments.js';
import { currentSessionRoot, mutateSession, readSessionDetail, tableGridVersion } from '../../src/server/table-sessions.js';
import { mutateOrder } from '../../src/server/orders.js';
import { emptyOrderMeta } from '../../src/shared/order-contracts.js';
import { reversalBinding, reuseBinding, type PaymentResult, type Replacement } from '../../src/shared/payment-contracts.js';
import type { BillingResult } from '../../src/shared/billing-contracts.js';
import { billsFixture } from './bills-fixture.js';

type Paid = Extract<PaymentResult, { kind: 'payment' }>;
/** A TEST installation with issued invoices and payment helpers. Two biryanis bill at INR 430.50. */
export function paymentsFixture(path = ':memory:', at = '2026-10-25T10:00:00.000Z', options: { upiVerifier?: 'pending' | 'owner' | 'operator'; cashDrawer?: 'none' | 'simulated' } = {}) {
  const b = billsFixture(path, at);
  if (options.upiVerifier || options.cashDrawer) b.save({ ...b.settings, limits: { ...b.settings.limits, ...(options.upiVerifier ? { upiVerifier: options.upiVerifier } : {}) }, printing: { ...b.settings.printing, ...(options.cashDrawer ? { cashDrawer: options.cashDrawer } : {}) } }, 2);
  const run = (operation: string, payload: unknown, actor = b.owner, key: string = randomUUID(), approvalToken: string | null = null) => paymentOperation(b.db, b.config, actor.sessionToken, actor.csrfToken, key, operation, { payload, approvalToken }, b.ctx);
  const view = (invoiceId: string, actor = b.owner) => readInvoicePayments(b.db, b.config, actor.sessionToken, invoiceId, b.ctx);
  const review = (actor = b.owner) => paymentReview(b.db, b.config, actor.sessionToken, b.ctx);
  const find = (id: string) => { const invoiceId = String(b.db.prepare('SELECT invoice_id FROM payments WHERE id=?').get(id)!.invoice_id); return view(invoiceId).payments.find(p => p.id === id)!; };
  /** Issues invoices for an order and returns their ids. */
  const invoices = (orderId: string, extra: Record<string, unknown> = {}) => (b.issue(orderId, { print: false, ...extra }) as Extract<BillingResult, { kind: 'issued' }>).invoices.map(i => i.id);
  const invoice = (quantity = 2) => { const order = b.create(quantity); return { ...order, invoiceId: invoices(order.orderId)[0] }; };
  const cash = (invoiceId: string, amountPaise: number, tenderedPaise = amountPaise, actor = b.owner, key?: string) => run('cash', { invoiceId, expectedPaymentVersion: view(invoiceId).paymentVersion, amountPaise, tenderedPaise, received: true }, actor, key) as Paid;
  const upi = (invoiceId: string, amountPaise: number, reference: string | null = null, actor = b.owner, key?: string) => run('upi', { invoiceId, expectedPaymentVersion: view(invoiceId).paymentVersion, amountPaise, reference }, actor, key) as Paid;
  const confirmPayload = (paymentId: string, extra: Record<string, unknown> = {}) => ({ paymentId, expectedVersion: find(paymentId).version, channel: 'merchant-app', reference: null, note: null, reuseReview: null, verified: true, ...extra });
  const confirm = (paymentId: string, extra: Record<string, unknown> = {}, actor = b.owner, approvalToken: string | null = null) => run('confirm', confirmPayload(paymentId, extra), actor, undefined, approvalToken) as Paid;
  const approveReuse = (paymentId: string, reason: string) => b.grant(reuseBinding(find(paymentId), reason));
  const reversePayload = (paymentId: string, replacement: Replacement | null, reason = 'TEST wrong entry') => ({ paymentId, expectedVersion: find(paymentId).version, reason, replacement, entryMistake: true });
  const reverse = (paymentId: string, replacement: Replacement | null = null, reason = 'TEST wrong entry') => run('reverse', reversePayload(paymentId, replacement, reason), b.owner, undefined, b.grant(reversalBinding(find(paymentId), reason, replacement))) as Paid;
  const settingsVersion = () => Number(b.db.prepare('SELECT MAX(version) v FROM settings_revisions').get()!.v);
  /** Seats TEST Table A and saves a dine-in order on it. */
  const dineIn = () => {
    const sv = settingsVersion(), o = b.owner;
    const seated = mutateSession(b.db, b.config, o.sessionToken, o.csrfToken, randomUUID(), 'seat', { payload: { dayId: b.today(), expectedGridVersion: tableGridVersion(b.db), expectedSettingsVersion: sv, expectedEffectiveSettingsVersion: sv, tableIds: ['a'], guests: 2, assignedStaffId: null, confirmed: true }, approvalToken: null }, b.ctx);
    const selection = { expectedVersion: 2, expectedSettingsVersion: sv, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 2, optionIds: ['test-mild', 'test-egg'], chargeIds: [], note: '' };
    const order = mutateOrder(b.db, b.config, o.sessionToken, o.csrfToken, randomUUID(), 'create', { payload: { dayId: b.today(), expectedSettingsVersion: sv, expectedSessionId: seated.sessionId, expectedSessionVersion: currentSessionRoot(b.db, seated.sessionId).version, kind: 'dine-in', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection }], orderChargeIds: [], expectedCatalogueVersion: 2, hold: false, confirmed: true }, approvalToken: null }, b.ctx);
    return { ...order, sessionId: seated.sessionId };
  };
  const session = (id: string) => readSessionDetail(b.db, b.config, b.owner.sessionToken, id, undefined, b.ctx);
  return Object.defineProperties({ ...b, run, view, review, find, invoices, invoice, cash, upi, confirmPayload, confirm, approveReuse, reversePayload, reverse, settingsVersion, dineIn, session }, { owner: { get: () => b.owner } });
}
