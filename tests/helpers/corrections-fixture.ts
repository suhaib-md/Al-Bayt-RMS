import { randomUUID } from 'node:crypto';
import { correctionOperation, previewCredit, readInvoiceCorrections } from '../../src/server/corrections.js';
import { mutateOrder, previewOrderCancellation } from '../../src/server/orders.js';
import { refundBinding, withdrawBinding, type CorrectionResult, type CreditNext, type CreditRequest, type RefundDestination } from '../../src/shared/correction-contracts.js';
import type { AmendmentPreview, KitchenResult } from '../../src/shared/kitchen-contracts.js';
import type { RestaurantSettings } from '../../src/shared/settings-contracts.js';
import { paymentsFixture } from './payments-fixture.js';

export type Credited = Extract<CorrectionResult, { kind: 'credit' }>;
export type Refunded = Extract<CorrectionResult, { kind: 'refund' }>;
/** A TEST installation with a separate TCN credit-note series. Two biryanis bill at INR 430.50. */
export function correctionsFixture(path = ':memory:', at = '2026-10-25T10:00:00.000Z', options: Parameters<typeof paymentsFixture>[2] & { change?: (settings: RestaurantSettings) => void; creditPrefix?: string | null } = {}) {
  const p = paymentsFixture(path, at, options), settings = JSON.parse(String(p.db.prepare('SELECT payload_json FROM settings_revisions ORDER BY version DESC LIMIT 1').get()!.payload_json)) as RestaurantSettings;
  if (options.creditPrefix !== null) settings.invoicing = { ...settings.invoicing!, creditPrefix: options.creditPrefix ?? 'TCN' };
  options.change?.(settings); p.save(settings, p.settingsVersion());
  const correct = (operation: string, payload: unknown, actor = p.owner, key: string = randomUUID(), approvalToken: string | null = null) => correctionOperation(p.db, p.config, actor.sessionToken, actor.csrfToken, key, operation, { payload, approvalToken }, p.ctx);
  const corrections = (invoiceId: string, actor = p.owner) => readInvoiceCorrections(p.db, p.config, actor.sessionToken, invoiceId, p.ctx);
  const items = (invoiceId: string, quantity: number, next: CreditNext = 'final', index = 0): CreditRequest => { const v = corrections(invoiceId); return { invoiceId, expectedLedgerVersion: v.ledgerVersion, selection: { kind: 'items', lines: [{ lineId: v.lines[index].lineId, quantity }] }, next, reason: 'TEST wrong item billed' }; };
  const off = (invoiceId: string, amountPaise: number, index = 0): CreditRequest => { const v = corrections(invoiceId); return { invoiceId, expectedLedgerVersion: v.ledgerVersion, selection: { kind: 'amount', lines: [{ lineId: v.lines[index].lineId, amountPaise }] }, next: 'final', reason: 'TEST price reduced' }; };
  /** Everything still creditable on the invoice, item lines and order charges. */
  const all = (invoiceId: string, next: CreditNext = 'final'): CreditRequest => { const v = corrections(invoiceId); return { invoiceId, expectedLedgerVersion: v.ledgerVersion, selection: { kind: 'items', lines: v.lines.filter(l => l.remainingQuantity).map(l => ({ lineId: l.lineId, quantity: l.remainingQuantity })) }, next, reason: 'TEST whole bill wrong' }; };
  const preview = (request: CreditRequest, actor = p.owner) => previewCredit(p.db, p.config, actor.sessionToken, actor.csrfToken, request, p.ctx);
  const issuePayload = (request: CreditRequest) => ({ ...request, previewToken: preview(request).token, print: false, confirmed: true });
  const credit = (request: CreditRequest, actor = p.owner, key?: string) => correct('credit', issuePayload(request), actor, key, p.grant(preview(request).binding)) as Credited;
  const refund = (id: string) => { const invoiceId = String(p.db.prepare('SELECT invoice_id FROM refunds WHERE id=?').get(id)!.invoice_id); return corrections(invoiceId).refunds.find(r => r.id === id)!; };
  const requestPayload = (paymentId: string, amountPaise: number, destination: RefundDestination = 'cash-in-hand', extra: Record<string, unknown> = {}) => ({ paymentId, expectedLedgerVersion: corrections(p.find(paymentId).invoiceId).ledgerVersion, amountPaise, destination, reason: 'TEST money back', reopensBalance: false, confirmed: true, ...extra });
  const request = (paymentId: string, amountPaise: number, destination?: RefundDestination, extra?: Record<string, unknown>, actor = p.owner) => correct('request-refund', requestPayload(paymentId, amountPaise, destination, extra), actor) as Refunded;
  const step = (id: string, extra: Record<string, unknown> = {}) => ({ refundId: id, expectedVersion: refund(id).version, confirmed: true, ...extra });
  const approveRefund = (id: string, actor = p.owner) => correct('approve-refund', step(id), actor, undefined, p.grant(refundBinding(refund(id)))) as Refunded;
  const complete = (id: string, extra: Record<string, unknown> = {}, actor = p.owner, key?: string) => correct('complete-refund', step(id, { channel: null, reference: null, note: null, ...extra }), actor, key) as Refunded;
  const fail = (id: string, reason = 'TEST did not go through') => correct('fail-refund', step(id, { reason })) as Refunded;
  const start = (id: string) => correct('start-refund', step(id)) as Refunded;
  const withdraw = (id: string, reason = 'TEST not needed', approved = false) => correct('withdraw-refund', step(id, { reason }), p.owner, undefined, approved ? p.grant(withdrawBinding(refund(id), reason)) : null) as Refunded;
  /** Reduces every sent unit of the first line with an owner-approved kitchen amendment that records the loss. */
  const amend = (orderId: string, ticketId: string, quantity: number) => {
    const payload = { ...p.base(orderId), ticketId, lineId: p.detail(orderId).order.lines[0].id, reduceQuantity: quantity, note: null, reason: 'TEST guest left', prepared: true, wasteReason: 'TEST cooked and thrown away' }, previewed = p.op('amend-preview', payload) as AmendmentPreview;
    return p.op('amend', { ...payload, previewToken: previewed.token }, undefined, p.grant(previewed.binding)) as KitchenResult;
  };
  const cancelPayload = (orderId: string) => ({ ...p.base(orderId), reason: 'TEST guest left' });
  const cancelPreview = (orderId: string) => previewOrderCancellation(p.db, p.config, p.owner.sessionToken, p.owner.csrfToken, { operation: 'cancel', payload: cancelPayload(orderId) }, p.ctx);
  const cancel = (orderId: string, approvalToken: string | null = null) => mutateOrder(p.db, p.config, p.owner.sessionToken, p.owner.csrfToken, randomUUID(), 'cancel', { payload: { ...cancelPayload(orderId), previewToken: cancelPreview(orderId).token }, approvalToken }, p.ctx);
  return Object.defineProperties({ ...p, correct, corrections, items, off, all, previewCredit: preview, issuePayload, credit, refund, requestPayload, request, step, approveRefund, complete, fail, start, withdraw, amend, cancelPreview, cancel }, { owner: { get: () => p.owner } });
}
