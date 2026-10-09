import { z } from 'zod';
import type { RestaurantSettings } from './settings-contracts.js';

export type TableDefinition = RestaurantSettings['tables'][number];
export const tableSessionFactsSchema = z.object({
  tableId: z.string().min(1).max(64), sessionId: z.string().uuid(), version: z.number().int().positive().optional(),
  guests: z.number().int().positive().max(1000), openedAt: z.iso.datetime({ precision: 3 }),
  billRequested: z.boolean(), financialState: z.enum(['unbilled', 'unsettled', 'settled']),
  fulfilmentComplete: z.boolean(), clearanceRequired: z.boolean(),
}).strict();
// Internal projection boundary for P06.3/P11/P12/P06.5; never accepted from a browser write.
export type TableSessionFacts = z.infer<typeof tableSessionFactsSchema>;
export type TableState = 'free' | 'occupied' | 'bill-requested' | 'awaiting-settlement' | 'awaiting-clearance';
export const tableStateLabels: Record<TableState, string> = { free: 'Free', occupied: 'Occupied', 'bill-requested': 'Bill requested', 'awaiting-settlement': 'Awaiting settlement', 'awaiting-clearance': 'Awaiting clearance' };
export interface TableTile extends TableDefinition {
  state: TableState; session: { id: string; version?: number; guests: number; openedAt: string; elapsedMinutes: number | null } | null;
}
export interface TableGridView {
  settingsVersion: number; effectiveSettingsVersion: number; origin: 'unconfigured' | 'test' | 'configured';
  tradingDate: string | null; serverTime: string; tables: TableTile[]; archivedCount: number;
  sessionWorkflowEnabled: boolean; evidence: 'configured' | 'simulated';
  gridVersion?: number; dayId?: string | null; staffOptions?: { id: string; name: string }[];
}
