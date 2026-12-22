import { z } from 'zod';
import type { ApprovalBinding } from './auth-contracts.js';
import type { BillIdentity, FinancialBasis, InvoiceSummary, Particulars, TaxSummaryRow } from './billing-contracts.js';
import { referenceSchema, type OrderCompletion, type PaymentMethod, type UpiChannel } from './payment-contracts.js';

/** What happens to credited items. final: the customer is no longer charged. release: they return to the order, to be billed again or cancelled. */
export type CreditNext = 'final' | 'release';
export interface CreditGroup { profileId: string; profileLabel: string; taxablePaise: number; components: { label: string; rateBps: number; taxPaise: number }[] }
/** quantity 0 is a price reduction on a line rather than returned units. */
export interface CreditLine { lineId: string; name: string; quantity: number; groups: CreditGroup[]; taxablePaise: number; taxPaise: number; totalPaise: number }
/** taxable + tax = unrounded; unrounded + rounding = total credited. */
export interface CreditTotals { taxablePaise: number; taxPaise: number; unroundedPaise: number; roundingPaise: number; totalPaise: number }
/** The printable and stored credit note. It reduces an invoice; it never says that money was returned. */
export interface CreditDocument {
  id: string; kind: 'credit-note'; reference: string; dayId: string; orderId: string; orderReference: string; destination: string; at: string; actor: string; approver: string;
  creditId: string; identity: BillIdentity; particulars: Particulars; origin: 'test' | 'configured'; environment: string; financial: FinancialBasis;
  invoice: { id: string; number: string; issuedAt: string }; lines: CreditLine[]; taxSummary: TaxSummaryRow[]; totals: CreditTotals; reason: string; next: CreditNext;
  credit: { number: string; series: string; financialYear: string; sequence: number; settingsVersion: number; token: string; rules: string };
}
export interface CreditRecord { id: string; number: string; issuedAt: string; tradingDate: string; issuedBy: string; approvedBy: string; reason: string; next: CreditNext; totalPaise: number; lines: CreditLine[]; text: string }
export interface CreditPreview {
  token: string; binding: ApprovalBinding; lines: CreditLine[]; taxSummary: TaxSummaryRow[]; totals: CreditTotals; next: CreditNext;
  /** The invoice after this credit. */
  after: { netInvoicePaise: number; balancePaise: number; refundDuePaise: number };
  previewOnly: true;
}

/**
 * requested: asked for, waiting for the owner. approved: allowed, nothing sent. executing: a UPI transfer was started and is not confirmed.
 * failed: an attempt did not go through and the money is still owed. completed: money returned. withdrawn: no longer wanted; nothing was returned.
 */
export type RefundState = 'requested' | 'approved' | 'executing' | 'failed' | 'completed' | 'withdrawn';
export const refundDestinations = { 'cash-in-hand': 'Cash to the customer', 'original-upi': 'UPI account that paid', 'other-upi': 'Another UPI account' } as const;
export type RefundDestination = keyof typeof refundDestinations;
export interface RefundEvent { version: number; state: RefundState; at: string; by: string; note: string | null; channel: UpiChannel | null; reference: string | null; approver: string | null }
export interface RefundRecord {
  id: string; invoiceId: string; invoiceNumber: string; orderId: string; orderReference: string; paymentId: string; paymentMethod: PaymentMethod; paymentPaise: number;
  method: PaymentMethod; destination: RefundDestination; amountPaise: number; reason: string; state: RefundState; version: number; failedAttempts: number; reference: string | null;
  requestedAt: string; requestedBy: string; approvedBy: string | null; completedAt: string | null; completedBy: string | null; history: RefundEvent[];
}
export interface RefundablePayment { id: string; method: PaymentMethod; amountPaise: number; reference: string | null; confirmedAt: string; refundablePaise: number }
export interface CreditableLine { lineId: string; name: string; quantity: number; remainingQuantity: number; remainingPaise: number }
export interface InvoiceCorrections {
  invoice: InvoiceSummary; ledgerVersion: number; netInvoicePaise: number; netReceivedPaise: number; balancePaise: number;
  /** Money held beyond what the invoice now needs. */
  refundDuePaise: number; openRefundPaise: number;
  lines: CreditableLine[]; credits: CreditRecord[]; refunds: RefundRecord[]; payments: RefundablePayment[];
  credit: { available: boolean; reason: string | null }; completion: OrderCompletion; canVerifyUpi: boolean; dayOpen: boolean; drawer: 'none' | 'simulated';
}
export type CorrectionResult =
  | { kind: 'credit'; creditId: string; number: string; invoiceId: string; totalPaise: number; balancePaise: number; refundDuePaise: number; printJobId: string | null }
  | { kind: 'refund'; refundId: string; invoiceId: string; state: RefundState; amountPaise: number; balancePaise: number; refundDuePaise: number; drawer: 'none' | 'simulated' };

const uuid = z.string().uuid(), version = z.number().int().nonnegative().safe(), paise = z.number().int().min(1).max(1_000_000_000), lineId = z.string().min(1).max(80);
const text = (max: number) => z.string().trim().min(3, 'Enter at least 3 characters.').max(max).regex(/^[ -~]+$/, 'Use printable English characters.');
const once = <T extends { lineId: string }>(lines: T[]) => new Set(lines.map(line => line.lineId)).size === lines.length;
// The browser names lines and quantities or an amount; every tax and total figure is worked out by the service.
const creditSelection = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('items'), lines: z.array(z.object({ lineId, quantity: z.number().int().min(1).max(999) }).strict()).min(1).max(201).refine(once, 'Choose each line once.') }).strict(),
  z.object({ kind: z.literal('amount'), lines: z.array(z.object({ lineId, amountPaise: paise }).strict()).min(1).max(201).refine(once, 'Choose each line once.') }).strict(),
]);
const creditCore = { invoiceId: uuid, expectedLedgerVersion: version, selection: creditSelection, next: z.enum(['final', 'release']), reason: text(300) };
const releaseNeedsUnits = (value: { selection: { kind: string }; next: string }) => value.next !== 'release' || value.selection.kind === 'items';
export const creditPreviewSchema = z.object(creditCore).strict().refine(releaseNeedsUnits, { path: ['next'], message: 'Only whole items can return to the order.' });
export const creditIssueSchema = z.object({ ...creditCore, previewToken: z.string().regex(/^[0-9a-f]{64}$/), print: z.boolean(), confirmed: z.literal(true) }).strict().refine(releaseNeedsUnits, { path: ['next'], message: 'Only whole items can return to the order.' });
export type CreditRequest = z.infer<typeof creditPreviewSchema>;
export const refundRequestSchema = z.object({ paymentId: uuid, expectedLedgerVersion: version, amountPaise: paise, destination: z.enum(['cash-in-hand', 'original-upi', 'other-upi']), reason: text(500), reopensBalance: z.boolean(), confirmed: z.literal(true) }).strict();
const refund = { refundId: uuid, expectedVersion: version };
export const refundApproveSchema = z.object({ ...refund, confirmed: z.literal(true) }).strict();
export const refundStartSchema = z.object({ ...refund, confirmed: z.literal(true) }).strict();
export const refundCompleteSchema = z.object({ ...refund, channel: z.enum(['merchant-app', 'bank-app', 'bank-statement']).nullable(), reference: referenceSchema.nullable(), note: text(300).nullable(), confirmed: z.literal(true) }).strict();
export const refundNoteSchema = z.object({ ...refund, reason: text(500), confirmed: z.literal(true) }).strict();

/** What the owner approves: this refund in this state, its exact amount, where it goes and why. */
export const refundBinding = (record: { id: string; version: number; amountPaise: number; destination: RefundDestination; reason: string }): ApprovalBinding => ({ action: 'refund.approve', entityId: `${record.id}:${record.destination}`, entityVersion: record.version, amountPaise: record.amountPaise, reason: record.reason });
/** Dropping a refund the owner already approved needs the owner again. */
export const withdrawBinding = (record: { id: string; version: number; amountPaise: number }, reason: string): ApprovalBinding => ({ action: 'refund.withdraw', entityId: record.id, entityVersion: record.version, amountPaise: record.amountPaise, reason });
