import { z } from 'zod';
import type { CarriedItem, CloseSummary } from './day-close-contracts.js';

export const openBusinessDaySchema = z.object({
  tradingDate: z.iso.date().refine(date => date >= '2000-01-01' && date <= '9998-12-31', 'Choose a supported trading date.'),
  openingFloatPaise: z.number().int().nonnegative().safe().max(1_000_000_000),
  expectedVersion: z.number().int().nonnegative().safe(),
  expectedSettingsVersion: z.number().int().nonnegative().safe(),
  expectedEffectiveSettingsVersion: z.number().int().nonnegative().safe(),
  confirmed: z.literal(true, { error: 'Confirm the trading date and counted opening cash.' }),
}).strict();
export type OpenBusinessDayInput = z.infer<typeof openBusinessDaySchema>;
export interface OpeningPolicy {
  opener: 'owner' | 'operator'; openingDateWindowDays: number; cutoffReminder: string | null;
  pending: string[]; settingsOrigin: 'test' | 'configured' | 'unconfigured';
}
export interface BusinessDay {
  id: string; version: number; locationId: 'main'; tradingDate: string; openingFloatPaise: number;
  openedBy: string; openerName: string; openedAt: string; settingsVersion: number | null;
  origin: 'test'; policy: OpeningPolicy;
}
export interface BusinessDayView {
  version: number; settingsVersion: number; effectiveSettingsVersion: number; active: BusinessDay | null;
  policy: OpeningPolicy; canOpen: boolean; openingRestriction: string | null;
  suggestedFloatPaise: number | null; earliestTradingDate: string; serverLocalDate: string; serverTime: string;
  reminderDueAt: string | null; reminderDue: boolean;
  canClose: boolean; closeRestriction: string | null; lastClose: CloseSummary | null;
  /** Work the last close allowed to stay open and that still is. */
  carried: CarriedItem[];
}
export const kolkataDate = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 10);
export const shiftDate = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00.000Z`) + days * 86_400_000).toISOString().slice(0, 10);
// The cutoff is a reminder on the calendar day after the explicitly selected trading date.
export function cutoffDueAt(day: BusinessDay): string | null {
  return day.policy.cutoffReminder === null ? null : new Date(`${shiftDate(day.tradingDate, 1)}T${day.policy.cutoffReminder}:00+05:30`).toISOString();
}
