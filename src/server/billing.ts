import type { DatabaseSync } from 'node:sqlite';
import { consumeApprovalInTransaction, type AuthContext } from './auth.js';
import { AppError } from './errors.js';
import type { CalculationInput, DiscountInput } from './calculation.js';
import type { BillCalculation, DiscountAuthority, FinancialBasis } from '../shared/billing-contracts.js';
import type { OrderRecord } from '../shared/order-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

/** Builds calculation input only from what was accepted on the order: snapshotted prices, extras, charges and tax profiles. */
export function orderCalculationInput(order: OrderRecord, discount: DiscountInput | null, invoicedCharges: ReadonlySet<string> = new Set()): CalculationInput {
  // Only what is not yet on an issued invoice is billable: remaining line quantities and order charges not yet invoiced.
  const lines = order.lines.filter(line => line.quantity > line.allocatedQuantity), charges = order.charges.filter(charge => !invoicedCharges.has(charge.id));
  const bases = [...lines.map(line => line.snapshot.financial), ...charges.map(charge => charge.financial)];
  const basis = (value: (typeof bases)[number]): FinancialBasis => ({ status: value.status, registration: value.registration, priceBasis: value.priceBasis, rounding: value.rounding, roundingTie: value.roundingTie });
  if (!lines.length) throw new AppError('ORDER_NOT_BILLABLE', 422, 'This order has no remaining items to bill.');
  // Lines priced under different tax or rounding settings need an explicit authorised review, not a silent mixture.
  if (new Set(bases.map(value => JSON.stringify(basis(value)))).size !== 1) throw new AppError('FINANCIAL_BASIS_CHANGED', 409, 'Items on this order were accepted under different tax or rounding settings. Review the order before billing.');
  return {
    financial: basis(bases[0]), discount,
    lines: lines.map(line => ({ id: line.id, name: `${line.snapshot.item.name} / ${line.snapshot.variant.name}`, quantity: line.quantity - line.allocatedQuantity, parts: [
      { kind: 'item' as const, id: line.snapshot.variant.id, name: line.snapshot.item.name, unitPaise: line.snapshot.unitPricePaise, profile: line.snapshot.taxProfile },
      ...line.snapshot.modifiers.map(modifier => ({ kind: 'modifier' as const, id: modifier.id, name: modifier.name, unitPaise: modifier.pricePaise, profile: modifier.taxProfile })),
      ...line.snapshot.charges.map(charge => ({ kind: 'charge' as const, id: charge.id, name: charge.name, unitPaise: charge.pricePaise, profile: charge.taxProfile })),
    ] })),
    orderCharges: charges.map(charge => ({ id: charge.id, name: charge.name, pricePaise: charge.pricePaise, profile: charge.taxProfile })),
  };
}

/**
 * Discount authority (BIL-08). Proposal pending Q26/DEC-05: a discount within every configured operator limit (amount and
 * percentage of the discountable amount) needs no further approval; anything beyond, or any discount while both limits are
 * unset, needs fresh owner approval bound to this order version, calculation, amount and reason. Owners are held to the
 * same limits and approve freshly, as for other restricted actions.
 */
export function discountAuthority(limits: RestaurantSettings['limits'] | undefined, calculation: BillCalculation, order: { id: string; version: number }): DiscountAuthority {
  const discount = calculation.discount;
  if (!discount) return { requiresApproval: false, reason: 'No discount.', binding: null };
  const paise = limits?.operatorDiscountPaise ?? null, bps = limits?.operatorDiscountBps ?? null;
  const within = (paise !== null || bps !== null) && (paise === null || discount.amountPaise <= paise) && (bps === null || BigInt(discount.amountPaise) * 10_000n <= BigInt(bps) * BigInt(discount.eligiblePaise));
  if (within) return { requiresApproval: false, reason: 'Within the operator discount limit.', binding: null };
  return {
    requiresApproval: true,
    reason: paise === null && bps === null ? 'Discount limits are not set yet, so every discount needs fresh owner approval.' : 'This discount is above the operator limit and needs fresh owner approval.',
    binding: { action: 'billing.discount', entityId: `${order.id}:${calculation.token}`, entityVersion: order.version, amountPaise: discount.amountPaise, reason: discount.reason },
  };
}

/** For the transaction that applies a discount (P11 draft or issue): consumes a fresh approval for exactly this binding. */
export function authorizeDiscountInTransaction(db: DatabaseSync, requesterId: string, authority: DiscountAuthority, approvalToken: string | null, ctx: AuthContext) {
  if (!authority.requiresApproval) return null;
  if (!approvalToken || !authority.binding) throw new AppError('APPROVAL_REQUIRED', 403, 'A fresh approval for this exact discount is required.');
  return consumeApprovalInTransaction(db, approvalToken, requesterId, authority.binding, ctx);
}
