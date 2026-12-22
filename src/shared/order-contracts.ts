import { z } from 'zod';
import { selectionSchema, type LineSnapshot } from './catalogue-contracts.js';
import type { ApprovalBinding } from './auth-contracts.js';
import type { SessionRecord } from './session-contracts.js';

const uuid = z.string().uuid();
const version = z.number().int().nonnegative().safe();
const note = z.string().max(200).regex(/^[\x20-\x7e]*$/, 'Use printable English characters (maximum 200).');
const optionalText = (max: number) => z.string().trim().max(max).regex(/^[\x20-\x7e]*$/, 'Use printable English characters.').nullable();
const reason = z.string().trim().min(3).max(500).regex(/^[\x20-\x7e]+$/, 'Use printable English characters.');
const chargeIds = z.array(z.string().min(1).max(80)).max(100).refine(ids => new Set(ids).size === ids.length, 'Select each charge once.');
export const orderMetaSchema = z.object({ customerName: optionalText(80), phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Enter 7–15 digits, with an optional leading +, or leave the phone empty.').nullable(), pickupMinutes: z.number().int().min(1).max(1440).nullable(), packing: z.enum(['none', 'parcel']), packingNote: note, note }).strict();
export const emptyOrderMeta = (): OrderMeta => ({ customerName: null, phone: null, pickupMinutes: null, packing: 'none', packingNote: '', note: '' });
export type OrderMeta = z.infer<typeof orderMetaSchema>;
export const additionSchema = z.object({ intentId: uuid, selection: selectionSchema }).strict();
export type OrderAddition = z.infer<typeof additionSchema>;
const context = { expectedSettingsVersion: version, expectedSessionId: uuid.nullable(), expectedSessionVersion: version.min(1).nullable() };
const base = { ...context, orderId: uuid, expectedVersion: version.min(1) };
export const createOrderSchema = z.object({ ...context, dayId: uuid, kind: z.enum(['dine-in', 'takeaway']), source: z.enum(['counter', 'whatsapp']), sourceReference: optionalText(80), meta: orderMetaSchema, additions: z.array(additionSchema).min(1).max(100), orderChargeIds: chargeIds, expectedCatalogueVersion: version.min(1), hold: z.boolean(), confirmed: z.literal(true) }).strict();
export const saveOrderSchema = z.object({ ...base, meta: orderMetaSchema, additions: z.array(additionSchema).max(100), noteChanges: z.array(z.object({ lineId: uuid, note }).strict()).max(100), orderChargeIds: chargeIds, expectedCatalogueVersion: version.min(1), hold: z.boolean(), reason, confirmed: z.literal(true) }).strict();
export const orderStateSchema = z.object({ ...base, confirmed: z.literal(true) }).strict();
export const cancelLinesCoreSchema = z.object({ ...base, changes: z.array(z.object({ lineId: uuid, quantity: z.number().int().min(1).max(999) }).strict()).min(1).max(100), reason, confirmed: z.literal(true) }).strict();
export const cancelOrderCoreSchema = z.object({ ...base, reason, confirmed: z.literal(true) }).strict();
export const cancelLinesSchema = cancelLinesCoreSchema.extend({ previewToken: z.string().length(64) });
export const cancelOrderSchema = cancelOrderCoreSchema.extend({ previewToken: z.string().length(64) });
export type OrderState = 'open' | 'held' | 'cancelled';
export type AcceptedOrderCharge = LineSnapshot['charges'][number] & { catalogueVersion: number; settingsVersion: number; financial: LineSnapshot['financial']; origin: 'test' | 'configured' };
export interface OrderLine { id: string; intentId: string; snapshot: LineSnapshot; quantity: number; note: string; sentQuantity: number; allocatedQuantity: number }
export interface OrderRecord { id: string; reference: string; dayId: string; tradingDate: string; sessionId: string | null; kind: 'dine-in' | 'takeaway'; source: 'counter' | 'whatsapp'; sourceReference: string | null; createdAt: string; openedBy: string; openedByName: string; origin: 'test'; version: number; status: OrderState; updatedAt: string; meta: OrderMeta; lines: OrderLine[]; charges: AcceptedOrderCharge[]; provisionalPaise: number }
const reference = z.string().min(1).max(64);
export const orderDependenciesSchema = z.object({ verified: z.boolean(), evidence: z.enum(['authoritative', 'simulation']), lineFacts: z.array(z.object({ lineId: uuid, sentQuantity: z.number().int().min(0).max(999), allocatedQuantity: z.number().int().min(0).max(999) }).strict()).max(100), unresolvedKitchen: z.number().int().nonnegative().max(100000), pendingPayments: z.number().int().nonnegative().max(100000), refundPaise: z.number().int().nonnegative().safe(), orderChargesAllocated: z.boolean(), kots: z.array(reference).max(200), invoices: z.array(z.object({ id: reference, number: z.string().min(1).max(16), balancePaise: z.number().int().nonnegative().safe().max(1_000_000_000) }).strict()).max(200), payments: z.array(reference).max(200), refunds: z.array(reference).max(200), adjustments: z.array(reference).max(200) }).strict();
export type OrderDependencies = z.infer<typeof orderDependenciesSchema>;
export interface OrderDetail { order: OrderRecord; session: SessionRecord | null; dependencies: OrderDependencies; dependencyVersion: number; maxLineQuantity: number; settingsVersion: number; revisions: { version: number; at: string; actor: string; action: string; reason: string; lines: { id: string; quantity: number; note: string }[]; approval: { approver: string; action: string; amountPaise: number | null } | null }[]; beforeVersion: number | null; financialWorkflowAvailable: false; kitchenWorkflowAvailable: boolean }
export interface OrderResult { orderId: string; reference: string; version: number }
export interface OrderList { orders: { id: string; reference: string; kind: OrderRecord['kind']; source: OrderRecord['source']; status: OrderState; version: number; updatedAt: string; units: number }[]; beforeOrdinal: number | null; cursor: number }
/** What is still open on an order somebody wants to cancel as a whole. */
export interface OrderDisposition { sentUnits: number; billedUnits: number; balancePaise: number; receivedPaise: number; refundPaise: number; pendingPayments: number }
export interface CancellationPreview { token: string; binding: ApprovalBinding; requiresApproval: boolean; blockers: string[]; provisionalPaise: number; disposition: OrderDisposition | null; changes: { lineId: string; name: string; quantity: number }[] }
