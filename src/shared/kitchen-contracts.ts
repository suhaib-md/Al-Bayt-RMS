import { z } from 'zod';
import type { BillDocument } from './billing-contracts.js';
const uuid = z.string().uuid();
const version = z.number().int().positive().safe();
const text = z.string().max(200).regex(/^[\x20-\x7e]*$/, 'Use supported printable English characters.');
const reason = z.string().trim().min(3).max(500).regex(/^[\x20-\x7e]+$/);
const orderContext = { orderId: uuid, expectedVersion: version, expectedSettingsVersion: z.number().int().nonnegative().safe(), expectedSessionId: uuid.nullable(), expectedSessionVersion: version.nullable(), confirmed: z.literal(true) };
export const dispatchSchema = z.object(orderContext).strict();
export const amendmentSchema = z.object({ ...orderContext, ticketId: uuid, lineId: uuid, reduceQuantity: z.number().int().min(0).max(999), note: text.nullable(), reason, prepared: z.boolean(), wasteReason: reason.nullable() }).strict().superRefine((v,c) => { if (v.prepared && (!v.reduceQuantity || !v.wasteReason)) c.addIssue({ code: 'custom', path: ['wasteReason'], message: 'Prepared-item reduction needs a waste/loss reason.' }); if (!v.prepared && v.wasteReason !== null) c.addIssue({ code: 'custom', path: ['wasteReason'], message: 'Record waste only for an explicitly identified prepared reduction.' }); });
export const acknowledgeSchema = z.object({ ticketId: uuid, confirmed: z.literal(true) }).strict();
export const printRecoverySchema = z.object({ jobId: uuid, expectedVersion: version, reason, confirmed: z.literal(true) }).strict();
export const reprintSchema = printRecoverySchema.extend({ expectedSettingsVersion: version });
export const testPrinterSchema = z.object({ role: z.enum(['kitchen','counter']), expectedSettingsVersion: version, confirmed: z.literal(true) }).strict();
export type PrintState = 'pending' | 'sending' | 'adapter-accepted' | 'failed' | 'uncertain' | 'manually-resolved';
export interface KitchenItem { lineId: string; name: string; variant: string; modifiers: string[]; quantity: number; note: string; previousNote?: string; prepared?: boolean; wasteReason?: string | null }
export interface KitchenDocument { id: string; kind: 'dispatch' | 'amendment' | 'test'; reference: string; dayId: string | null; orderId: string | null; orderReference: string | null; originalTicketId: string | null; originalReference: string | null; destination: string; at: string; actor: string; reason: string; orderNote: string; packing: string; items: KitchenItem[] }
export interface PrinterRoute { role: 'kitchen' | 'counter'; mode: 'pending' | 'simulated' | 'device-pending-verification'; label: string | null; columns: 32 | 42 | 48; copies: number; simulatedOutcome: 'accepted' | 'definite-failure' | 'uncertain' }
export interface PrintJob { id: string; document: KitchenDocument | BillDocument; route: PrinterRoute; duplicate: boolean; text: string; requestedAt: string; requestedBy: string; reason: string; version: number; state: PrintState; attempts: number; detail: string; paperStatus: 'unknown'; nextAttemptAt: string | null; history: { version: number; state: PrintState; at: string; actor: string; detail: string }[] }
export interface KitchenView { tickets: { document: KitchenDocument; acknowledged: boolean; awaitingAcknowledgement: boolean }[]; beforeOrdinal: number | null; jobs: PrintJob[]; jobsBeforeOrdinal: number | null; routes: PrinterRoute[]; settingsVersion: number; canDispatch: boolean; canRecover: boolean; physicalPrinterStatus: 'unknown'; cursor: number }
export interface KitchenResult { ticketId?: string; reference?: string; orderId?: string; version?: number; jobId?: string; acknowledged?: boolean }
export interface AmendmentPreview { token: string; binding: { action: string; entityId: string; entityVersion: number; amountPaise: number; reason: string }; originalReference: string; item: string; remainingSent: number; reduceQuantity: number; previousNote: string; nextNote: string; requiresApproval: true }
