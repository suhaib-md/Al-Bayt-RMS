import { z } from 'zod';
import type { ApprovalBinding } from './auth-contracts.js';
import type { InvoiceSummary } from './billing-contracts.js';
import type { RefundRecord } from './correction-contracts.js';

export type PaymentMethod = 'cash' | 'upi';
/** pending: recorded, not verified. confirmed: money received. rejected: a pending entry found not received. reversed: a confirmed entry that was a mistake. */
export type PaymentState = 'pending' | 'confirmed' | 'rejected' | 'reversed';
export const upiChannels = { 'merchant-app': 'Merchant app', 'bank-app': 'Bank app or net banking', 'bank-statement': 'Bank or merchant statement' } as const;
export type UpiChannel = keyof typeof upiChannels;
export interface PaymentEvent { version: number; state: PaymentState; at: string; by: string; note: string | null; channel: UpiChannel | null; reference: string | null; approver: string | null }
export interface ReferenceUse { paymentId: string; invoiceNumber: string; amountPaise: number; state: PaymentState }
export interface PaymentRecord {
  id: string; invoiceId: string; invoiceNumber: string; orderId: string; orderReference: string; method: PaymentMethod; amountPaise: number;
  tenderedPaise: number | null; changePaise: number | null; reference: string | null; state: PaymentState; version: number;
  recordedAt: string; recordedBy: string; confirmedAt: string | null; confirmedBy: string | null; channel: UpiChannel | null;
  /** Refunded, or being refunded, against this payment. */
  refundPaise: number;
  replacesId: string | null; replacedById: string | null; referenceUses: ReferenceUse[]; history: PaymentEvent[];
}
export type ExceptionKind = 'reused-reference' | 'statement-difference';
export const differenceKinds = { 'not-on-statement': 'Recorded here but not on the statement', 'amount-differs': 'Amount is different on the statement', 'not-recorded': 'On the statement but not recorded here' } as const;
export type DifferenceKind = keyof typeof differenceKinds;
export interface PaymentException {
  id: string; kind: ExceptionKind; difference: DifferenceKind | null; paymentId: string | null; invoiceNumber: string | null; recordedPaise: number | null; statementPaise: number | null; reference: string | null;
  state: 'open' | 'investigating' | 'resolved'; version: number; openedAt: string; openedBy: string; history: { version: number; state: 'open' | 'investigating' | 'resolved'; at: string; by: string; note: string }[];
}
export interface OrderCompletion { ready: boolean; blockers: string[] }
export interface InvoicePayments {
  invoice: InvoiceSummary; paymentVersion: number; confirmedPaise: number; pendingPaise: number; balancePaise: number; creditedPaise: number; refundedPaise: number; refundDuePaise: number; openRefundPaise: number;
  /** What may still be recorded: the balance less amounts awaiting UPI verification. */
  availablePaise: number;
  payments: PaymentRecord[]; siblings: { id: string; number: string; balancePaise: number; pendingPaise: number }[]; completion: OrderCompletion;
  canVerifyUpi: boolean; dayOpen: boolean; drawer: 'none' | 'simulated';
}
/** Each figure counts on the day it happened. Receipts and refunds stay separate; only completed refunds count. */
export interface DayTotals { tradingDate: string; invoicedPaise: number; creditedPaise: number; cashPaise: number; upiPaise: number; pendingPaise: number; cashRefundedPaise: number; upiRefundedPaise: number }
export interface PaymentReview {
  /** Refunds still to finish, and money held beyond an invoice that nobody has asked to refund yet. */
  refunds: RefundRecord[]; refundsDue: { invoiceId: string; invoiceNumber: string; orderReference: string; duePaise: number }[];
  pending: PaymentRecord[]; exceptions: PaymentException[]; resolved: PaymentException[]; totals: DayTotals | null; canVerifyUpi: boolean; dayOpen: boolean; drawer: 'none' | 'simulated';
}
export type PaymentResult =
  | { kind: 'payment'; paymentId: string; invoiceId: string; state: PaymentState; amountPaise: number; changePaise: number | null; balancePaise: number; paymentVersion: number; drawer: 'none' | 'simulated'; replacementId: string | null }
  | { kind: 'exception'; exceptionId: string; state: PaymentException['state'] }
  | { kind: 'drawer'; drawerEventId: string };

const uuid = z.string().uuid(), version = z.number().int().nonnegative().safe(), paise = z.number().int().min(1).max(1_000_000_000);
const text = (max: number) => z.string().trim().min(3, 'Enter at least 3 characters.').max(max).regex(/^[ -~]+$/, 'Use printable English characters.');
// Spaces are dropped and letters capitalised so the same reference typed differently is still recognised.
export const referenceSchema = z.string().transform(value => value.replace(/\s+/g, '').toUpperCase()).pipe(z.string().regex(/^[A-Z0-9][A-Z0-9./_-]{3,39}$/, 'Enter the 4–40 character reference shown in the merchant or bank app.'));
const channel = z.enum(['merchant-app', 'bank-app', 'bank-statement']);
export const cashSchema = z.object({ invoiceId: uuid, expectedPaymentVersion: version, amountPaise: paise, tenderedPaise: paise, received: z.literal(true) }).strict();
export const upiSchema = z.object({ invoiceId: uuid, expectedPaymentVersion: version, amountPaise: paise, reference: referenceSchema.nullable() }).strict();
export const confirmSchema = z.object({ paymentId: uuid, expectedVersion: version, channel, reference: referenceSchema.nullable(), note: text(300).nullable(), reuseReview: text(500).nullable(), verified: z.literal(true) }).strict();
export const rejectSchema = z.object({ paymentId: uuid, expectedVersion: version, reason: text(500), confirmed: z.literal(true) }).strict();
export const replacementSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('cash'), amountPaise: paise, tenderedPaise: paise }).strict(),
  z.object({ method: z.literal('upi'), amountPaise: paise, reference: referenceSchema.nullable() }).strict(),
]);
/** entryMistake: nothing is being handed back. Returning real money is a refund, which this does not record. */
export const reverseSchema = z.object({ paymentId: uuid, expectedVersion: version, reason: text(500), replacement: replacementSchema.nullable(), entryMistake: z.literal(true) }).strict();
export const differenceSchema = z.object({ difference: z.enum(['not-on-statement', 'amount-differs', 'not-recorded']), paymentId: uuid.nullable(), statementPaise: z.number().int().nonnegative().max(1_000_000_000).nullable(), reference: referenceSchema.nullable(), note: text(500) }).strict()
  .superRefine((value, ctx) => {
    if ((value.difference === 'not-recorded') !== (value.paymentId === null)) ctx.addIssue({ code: 'custom', path: ['paymentId'], message: value.paymentId ? 'A receipt that is not recorded here has no payment to link.' : 'Choose the recorded payment.' });
    if (value.difference !== 'not-on-statement' && !value.statementPaise) ctx.addIssue({ code: 'custom', path: ['statementPaise'], message: 'Enter the amount on the statement.' });
  });
export const exceptionNoteSchema = z.object({ exceptionId: uuid, expectedVersion: version, note: text(500) }).strict();
export const drawerSchema = z.object({ reason: text(500), confirmed: z.literal(true) }).strict();
export type Replacement = z.infer<typeof replacementSchema>;

/** What the owner approves: this payment, this state of it, its amount, and exactly what replaces it. */
export const reversalBinding = (payment: { id: string; version: number; amountPaise: number }, reason: string, replacement: Replacement | null): ApprovalBinding => ({ action: 'payment.reverse', entityId: `${payment.id}:${replacement ? `${replacement.method}:${replacement.amountPaise}` : 'none'}`, entityVersion: payment.version, amountPaise: payment.amountPaise, reason });
export const reuseBinding = (payment: { id: string; version: number; amountPaise: number }, reason: string): ApprovalBinding => ({ action: 'payment.reference-reuse', entityId: payment.id, entityVersion: payment.version, amountPaise: payment.amountPaise, reason });
export const drawerBinding = (reason: string): ApprovalBinding => ({ action: 'payment.open-drawer', entityId: 'cash-drawer', entityVersion: 1, reason });
