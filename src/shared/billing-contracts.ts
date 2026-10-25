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
export interface CreditAmounts { lineId: string; quantity: number; grossPaise: number; discountPaise: number; taxablePaise: number; taxPaise: number; totalPaise: number; components: { profileId: string; label: string; rateBps: number; taxPaise: number }[] }
export interface DiscountAuthority { requiresApproval: boolean; reason: string; binding: ApprovalBinding | null }
export interface BillingPreview { orderId: string; orderReference: string; orderVersion: number; calculatedAt: string; calculation: BillCalculation; authority: DiscountAuthority; previewOnly: true }

const reason = z.string().trim().min(3).max(500).regex(/^[\x20-\x7e]+$/, 'Use printable English characters.');
export const discountRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('fixed'), amountPaise: z.number().int().min(1).max(1_000_000_000), reason }).strict(),
  z.object({ kind: z.literal('percent'), basisPoints: z.number().int().min(1).max(10_000), reason }).strict(),
]);
// The browser names the order and an optional discount only; prices, rates and totals always come from saved records.
export const billingPreviewSchema = z.object({ orderId: z.string().uuid(), expectedVersion: z.number().int().positive().safe(), discount: discountRequestSchema.nullable() }).strict();
export type BillingPreviewInput = z.infer<typeof billingPreviewSchema>;
