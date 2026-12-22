import { z } from 'zod';
import type { ApprovalBinding } from './auth-contracts.js';
import type { DayTotals } from './payment-contracts.js';

export type MovementKind = 'paid-in' | 'paid-out';
/** Development proposals pending DEC-07: what cash put into or taken out of the drawer was for. */
export const movementCategories = {
  'paid-in': { 'extra-change': 'Extra change or float', 'other-in': 'Other cash put in' },
  'paid-out': { supplies: 'Shop supplies', 'staff-expense': 'Staff expense', 'bank-deposit': 'Taken to the bank', 'other-out': 'Other cash taken out' },
} as const satisfies Record<MovementKind, Record<string, string>>;
export const movementLabel = (kind: MovementKind, category: string) => (movementCategories[kind] as Record<string, string>)[category] ?? category;
/** Cash put in or taken out for something other than a sale or a refund. A correction cancels one entry in full and links to it. */
export interface CashMovement {
  id: string; kind: MovementKind; category: string; amountPaise: number; reason: string; at: string; by: string; approvedBy: string | null;
  correctsId: string | null; correctedById: string | null;
}
/** expected = float + collected - earlier-day corrections + paid in - refunds completed in cash - paid out. */
export interface DrawerCash {
  openingFloatPaise: number;
  /** Cash payments confirmed less cash entries reversed, as posted on this day. Change given back is never included. */
  collectedPaise: number;
  /** The part of collectedPaise that only corrects an earlier day's entry. That cash was already in the earlier day's count. */
  earlierDayPaise: number;
  paidInPaise: number; paidOutPaise: number; refundedPaise: number; expectedPaise: number;
}
export interface CashView {
  day: { id: string; tradingDate: string } | null; movements: CashMovement[];
  /** Only for accounts that may close the day or see reports. */
  drawer: DrawerCash | null;
  /** A larger amount needs a fresh owner approval; null means every movement does. */
  approvalLimitPaise: number | null;
}

export const closeItemKinds = {
  order: 'Unfinished order', table: 'Table still seated', upi: 'UPI not verified', refund: 'Refund not finished', 'refund-due': 'Refund owed, not asked for',
  'payment-exception': 'Payment exception', print: 'Print needs review',
} as const;
export type CloseItemKind = keyof typeof closeItemKinds;
export interface CloseItem {
  kind: CloseItemKind; id: string; reference: string; detail: string; amountPaise: number;
  /** The trading date it was first carried from, if an earlier close already allowed it to stay open. */
  carriedFrom: string | null;
}
export interface CarriedItem extends CloseItem { responsible: string; reason: string }
export interface CloseTotals extends DayTotals { orders: number; invoices: number; creditNotes: number }
export interface ClosePreview {
  dayId: string; tradingDate: string; openedAt: string; openedBy: string; drawer: DrawerCash; totals: CloseTotals;
  countedPaise: number | null; variancePaise: number | null; varianceLimitPaise: number | null;
  /** Outside the limit, or any difference while no limit is set: needs an explanation and the owner. */
  varianceNeedsApproval: boolean;
  items: CloseItem[]; policy: 'block' | 'approved-exceptions';
  /** Policy answers the owner has not given; the restrictive choice applies. */
  pending: string[];
  /** Work is open and the current policy does not let the owner carry it. */
  blocked: boolean; needsApproval: boolean;
  responsible: { id: string; name: string } | null; staffOptions: { id: string; name: string }[];
  /** Shown, never a blocker. Food handover is not recorded until later work, so it can only be reported. */
  notices: { sentOrders: number; printsWaiting: number; backup: { healthy: boolean; detail: string } };
  token: string; previewOnly: true;
}
export type CloseBackupState = 'pending' | 'verified' | 'failed' | 'verified-later';
export interface CloseBackup { state: CloseBackupState; at: string | null; detail: string }
/** Exactly what was approved and counted at the moment of closing; never recalculated. */
export interface CloseSnapshot {
  drawer: DrawerCash; totals: CloseTotals; countedPaise: number; variancePaise: number; varianceLimitPaise: number | null; varianceReason: string | null; carryReason: string | null;
  policy: ClosePreview['policy']; pending: string[]; notices: ClosePreview['notices']; settingsVersion: number; token: string;
}
export interface CloseSummary {
  id: string; dayId: string; tradingDate: string; closedAt: string; closedBy: string; approvedBy: string | null; carried: number; stillOpen: number; backup: CloseBackup;
  /** Null for staff who may not see this close's cash. */
  cash: { expectedPaise: number; countedPaise: number; variancePaise: number } | null;
}
export interface CloseRecord extends CloseSummary {
  openedAt: string; openedBy: string; snapshot: CloseSnapshot;
  /** As approved at close. "open" and "lastChange" describe the live record now and are kept apart from the snapshot. */
  items: (CarriedItem & { open: boolean; lastChange: { at: string; by: string } | null })[];
}
export interface CloseHistory { closes: CloseSummary[]; beforeOrdinal: number | null }
export type DayCloseResult =
  | { kind: 'movement'; movementId: string; dayId: string }
  | { kind: 'close'; closeId: string; dayId: string; tradingDate: string; variancePaise: number; carried: number; backupRunId: string };

const uuid = z.string().uuid(), paise = z.number().int().min(1).max(1_000_000_000), counted = z.number().int().nonnegative().max(1_000_000_000);
const text = (max: number) => z.string().trim().min(3, 'Enter at least 3 characters.').max(max).regex(/^[ -~]+$/, 'Use printable English characters.');
export const movementSchema = z.object({ dayId: uuid, kind: z.enum(['paid-in', 'paid-out']), category: z.string().max(40), amountPaise: paise, reason: text(200), confirmed: z.literal(true) }).strict()
  .refine(value => Object.hasOwn(movementCategories[value.kind], value.category), { path: ['category'], message: 'Choose what the cash was for.' });
export const movementCorrectionSchema = z.object({ movementId: uuid, reason: text(200), confirmed: z.literal(true) }).strict();
export const closePreviewSchema = z.object({ dayId: uuid, countedPaise: counted.nullable(), responsibleId: uuid.nullable() }).strict();
export const closeSchema = z.object({ dayId: uuid, countedPaise: counted, responsibleId: uuid.nullable(), varianceReason: text(200).nullable(), carryReason: text(200).nullable(), previewToken: z.string().length(64), confirmed: z.literal(true) }).strict();
export type MovementInput = z.infer<typeof movementSchema>;
export type ClosePreviewInput = z.infer<typeof closePreviewSchema>;
export type CloseInput = z.infer<typeof closeSchema>;

export const movementBinding = (input: Pick<MovementInput, 'dayId' | 'kind' | 'category' | 'amountPaise' | 'reason'>): ApprovalBinding => ({ action: `cash-movement.${input.kind}`, entityId: `${input.dayId}:${input.category}`, entityVersion: 1, amountPaise: input.amountPaise, reason: input.reason });
export const movementCorrectionBinding = (movement: Pick<CashMovement, 'id' | 'amountPaise'>, reason: string): ApprovalBinding => ({ action: 'cash-movement.correct', entityId: movement.id, entityVersion: 1, amountPaise: movement.amountPaise, reason });
export const closeReason = (varianceReason: string | null, carryReason: string | null) => [varianceReason && `Cash difference: ${varianceReason}`, carryReason && `Carried forward: ${carryReason}`].filter(Boolean).join(' | ') || 'Counted and closed with nothing outstanding.';
/** The preview token covers the counted cash, every figure, every open item and who takes them over, so an approval fits only that exact close. */
export const closeBinding = (preview: Pick<ClosePreview, 'dayId' | 'token' | 'variancePaise'>, varianceReason: string | null, carryReason: string | null): ApprovalBinding => ({ action: 'business-day.close', entityId: `${preview.dayId}:${preview.token}`, entityVersion: 1, amountPaise: Math.abs(preview.variancePaise ?? 0), reason: closeReason(varianceReason, carryReason) });
