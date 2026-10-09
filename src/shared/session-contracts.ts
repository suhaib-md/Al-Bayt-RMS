import { z } from 'zod';
import type { TableDefinition } from './table-contracts.js';
const version = z.number().int().nonnegative().safe();
const uuid = z.string().uuid();
const reason = z.string().trim().min(3).max(500).regex(/^[\x20-\x7e]+$/, 'Use supported English printable characters.');
const ids = z.array(z.string().min(1).max(64)).min(1).max(100).refine(values => new Set(values).size === values.length, 'Choose each table once.');
const base = { expectedGridVersion: version, expectedSettingsVersion: version, expectedEffectiveSettingsVersion: version };
const session = { ...base, sessionId: uuid, expectedSessionVersion: version.min(1) };
export const seatSchema = z.object({ ...base, dayId: uuid, tableIds: ids, guests: z.number().int().min(1).max(1000), assignedStaffId: uuid.nullable(), confirmed: z.literal(true) }).strict();
export const moveSchema = z.object({ ...session, tableIds: ids, reason, previewToken: z.string().length(64), confirmed: z.literal(true) }).strict();
export const mergeSchema = z.object({ ...session, targetSessionId: uuid, expectedTargetVersion: version.min(1), reason, previewToken: z.string().length(64), confirmed: z.literal(true) }).strict();
export const releaseSchema = z.object({ ...session, reason, previewToken: z.string().length(64), departed: z.literal(true), cleared: z.boolean(), exception: z.boolean(), confirmed: z.literal(true) }).strict();
export const billRequestSchema = z.object({ ...session, confirmed: z.literal(true) }).strict();
export const previewSchema = z.discriminatedUnion('action', [
  z.object({ ...session, action: z.literal('move'), tableIds: ids }).strict(),
  z.object({ ...session, action: z.literal('merge'), targetSessionId: uuid, expectedTargetVersion: version.min(1) }).strict(),
  z.object({ ...session, action: z.literal('release') }).strict(),
]);
export const workSchema = z.object({
  orderId: z.string().min(1).max(64), reference: z.string().min(1).max(80),
  unresolvedKitchen: z.number().int().min(0).max(1_000_000), unbilledQuantity: z.number().int().min(0).max(1_000_000), pendingPayments: z.number().int().min(0).max(1_000_000),
  refundPaise: z.number().int().nonnegative().safe().max(1_000_000_000),
  invoices: z.array(z.object({ id: z.string().min(1).max(64), number: z.string().min(1).max(16), balancePaise: z.number().int().nonnegative().safe().max(1_000_000_000) }).strict()).max(200),
  evidence: z.enum(['authoritative', 'simulation']),
}).strict().refine(work => new Set(work.invoices.map(invoice => invoice.id)).size === work.invoices.length, 'Invoice references must be unique.');
export type SessionWork = z.infer<typeof workSchema>;
export interface WorkSummary {
  complete: boolean; evidence: 'empty' | 'authoritative' | 'simulation';
  orders: { id: string; reference: string; sessionId: string; verified: boolean }[];
  invoices: SessionWork['invoices']; unresolvedKitchen: number; unbilledQuantity: number; pendingPayments: number; balancePaise: number; refundPaise: number;
}
export type TableSnapshot = TableDefinition & { settingsVersion: number };
export interface SessionRecord {
  id: string; dayId: string; openedBy: string; openedByName: string; openedAt: string; origin: 'test';
  version: number; status: 'open' | 'merged' | 'closed'; guests: number; staffId: string; staffName: string;
  tables: TableSnapshot[]; billRequested: boolean; mergedInto: string | null;
  clearance: 'staff-confirmed' | 'departure-confirmed'; policyPending: boolean;
}
export interface SessionDetail { session: SessionRecord; work: WorkSummary; revisions: { version: number; at: string; actor: string; reason: string; snapshot: SessionRecord }[] }
export interface SessionPreview {
  action: 'move' | 'merge' | 'release'; token: string; source: SessionRecord; target: SessionRecord | null;
  resultingTables: TableSnapshot[]; resultingGuests: number; work: WorkSummary; blockers: string[];
  exceptionAllowed: boolean;
}
export interface SessionMutationResult { sessionId: string; sessionVersion: number; gridVersion: number; tableIds: string[]; status: SessionRecord['status'] }
