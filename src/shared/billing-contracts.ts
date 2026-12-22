import { z } from 'zod';
import type { ApprovalBinding } from './auth-contracts.js';

export interface FinancialBasis {
  status: 'pending' | 'test' | 'approved'; registration: 'pending' | 'registered' | 'unregistered';
  priceBasis: 'pending' | 'inclusive' | 'exclusive'; rounding: 'pending' | 'nearest-paise' | 'nearest-rupee'; roundingTie: 'pending' | 'half-up' | 'half-even';
}
export interface CalculatedPart { kind: 'item' | 'modifier' | 'charge'; id: string; name: string; unitPaise: number; quantity: number; grossPaise: number; discountPaise: number; profileId: string }
export interface CalculatedGroup { profileId: string; profileLabel: string; grossPaise: number; discountPaise: number; taxablePaise: number; components: { label: string; rateBps: number; taxPaise: number }[] }
export interface CalculatedLine {
  id: string; kind: 'item' | 'order-charge'; name: string; quantity: number; parts: CalculatedPart[]; groups: CalculatedGroup[];
  grossPaise: number; discountPaise: number; taxablePaise: number; taxPaise: number; totalPaise: number;
}
export interface TaxSummaryRow { profileId: string; profileLabel: string; componentLabel: string; rateBps: number; taxablePaise: number; taxPaise: number }
/** gross − discount = taxable (exclusive prices); taxable + tax = unrounded; unrounded + rounding = payable. */
export interface BillTotals { grossPaise: number; discountPaise: number; taxablePaise: number; taxPaise: number; unroundedPaise: number; roundingPaise: number; payablePaise: number }
export interface AppliedDiscount { kind: 'fixed' | 'percent'; value: number; reason: string; eligiblePaise: number; amountPaise: number }
export interface BillCalculation {
  rules: string; token: string; origin: 'test' | 'configured'; financial: FinancialBasis; discount: AppliedDiscount | null;
  lines: CalculatedLine[]; taxSummary: TaxSummaryRow[]; totals: BillTotals;
}
export interface SplitChild { id: string; lines: CalculatedLine[]; taxSummary: TaxSummaryRow[]; totals: BillTotals }
export interface SplitResult { rules: string; parentToken: string; children: SplitChild[] }
export interface CreditAmounts { lineId: string; quantity: number; grossPaise: number; discountPaise: number; taxablePaise: number; taxPaise: number; totalPaise: number; components: { profileId: string; label: string; rateBps: number; taxPaise: number }[]; groups: { profileId: string; profileLabel: string; taxablePaise: number; components: { label: string; rateBps: number; taxPaise: number }[] }[] }
export interface BillIdentity { name: string; address: string; phone: string | null; email: string | null; receiptText: string | null; halalText: string | null; registration: FinancialBasis['registration']; registrationNumber: string | null }
export interface DiscountAuthority { requiresApproval: boolean; reason: string; binding: ApprovalBinding | null }
/** From confirmed payments only: an amount awaiting UPI verification never makes an invoice paid. credited: credit notes removed the whole amount. */
export type Settlement = 'unpaid' | 'part-paid' | 'paid' | 'credited';
export interface InvoiceSummary { id: string; number: string; orderId: string; orderReference: string; destination: string; issuedAt: string; issuedBy: string; payablePaise: number; balancePaise: number; confirmedPaise: number; pendingPaise: number; creditedPaise: number; refundedPaise: number; refundDuePaise: number; settlement: Settlement; origin: 'test' | 'configured'; documentType: Particulars['type']; split: { index: number; count: number } | null }
export interface BillingPreview {
  orderId: string; orderReference: string; orderVersion: number; calculatedAt: string; calculation: BillCalculation; authority: DiscountAuthority; previewOnly: true;
  split: SplitResult | null; invoices: InvoiceSummary[]; destination: string;
  issue: { available: boolean; reason: string | null; registration: FinancialBasis['registration'] };
}
/** The printable and stored form of a draft bill or an issued invoice. Invoices are never rewritten; duplicates reprint this snapshot. */
export interface BillDocument {
  id: string; kind: 'invoice' | 'draft-bill'; reference: string; dayId: string | null; orderId: string; orderReference: string; destination: string; at: string; actor: string;
  invoiceId: string | null; identity: BillIdentity; particulars: Particulars; origin: 'test' | 'configured'; environment: string; financial: FinancialBasis;
  split: { index: number; count: number } | null; lines: CalculatedLine[]; taxSummary: TaxSummaryRow[]; totals: BillTotals; discount: AppliedDiscount | null; discountNeedsApproval: boolean;
  invoice: { number: string; series: string; financialYear: string; sequence: number; settingsVersion: number; calculationToken: string; rules: string } | null;
}
export interface InvoiceDetail extends InvoiceSummary { snapshot: BillDocument; text: string; duplicateText: string; printJobs: { id: string; state: string; duplicate: boolean; requestedAt: string }[] }
export interface InvoiceList { invoices: InvoiceSummary[]; beforeOrdinal: number | null }
export type BillingResult =
  | { kind: 'issued'; orderId: string; version: number; invoices: { id: string; number: string; payablePaise: number }[]; printJobIds: string[] }
  | { kind: 'draft-printed'; orderId: string; references: string[]; printJobIds: string[] }
  | { kind: 'duplicate-queued'; invoiceId: string; number: string; printJobId: string };

const reason = z.string().trim().min(3).max(500).regex(/^[\x20-\x7e]+$/, 'Use printable English characters.');
export const discountRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('fixed'), amountPaise: z.number().int().min(1).max(1_000_000_000), reason }).strict(),
  z.object({ kind: z.literal('percent'), basisPoints: z.number().int().min(1).max(10_000), reason }).strict(),
]);
const printable = (max: number) => z.string().trim().min(1).max(max).regex(/^[ -~]+$/, 'Use printable English characters.');
// Business particulars are format-checked only; no statutory validation is claimed.
export const particularsSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('standard'), customerName: printable(80).nullable() }).strict(),
  z.object({ type: z.literal('business'), legalName: printable(120), address: printable(300), gstin: z.string().trim().regex(/^[0-9]{2}[A-Z0-9]{13}$/, 'Enter the 15-character registration number in capitals.') }).strict(),
]);
export type Particulars = z.infer<typeof particularsSchema>;
export const splitPlanSchema = z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/), lines: z.array(z.object({ lineId: z.string().min(1).max(80), quantity: z.number().int().min(1).max(999) }).strict()).min(1).max(201) }).strict()).min(2).max(20);
const uuid = z.string().uuid(), version = z.number().int().positive().safe(), token = z.string().regex(/^[0-9a-f]{64}$/);
// The browser names the order and an optional discount only; prices, rates and totals always come from saved records.
export const billingPreviewSchema = z.object({ orderId: uuid, expectedVersion: version, discount: discountRequestSchema.nullable(), split: splitPlanSchema.nullable().optional() }).strict();
export const issueSchema = z.object({ orderId: uuid, expectedVersion: version, previewToken: token, discount: discountRequestSchema.nullable(), split: splitPlanSchema.nullable(), particulars: particularsSchema, print: z.boolean(), confirmed: z.literal(true) }).strict();
export const printDraftSchema = z.object({ orderId: uuid, expectedVersion: version, previewToken: token, discount: discountRequestSchema.nullable(), split: splitPlanSchema.nullable(), confirmed: z.literal(true) }).strict();
export const duplicateSchema = z.object({ invoiceId: uuid, reason: printable(500).min(3), confirmed: z.literal(true) }).strict();
export type BillingPreviewInput = z.infer<typeof billingPreviewSchema>;
