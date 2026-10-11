import { z } from 'zod';
import type { RestaurantSettings } from './settings-contracts.js';

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/, 'Use a stable ID with letters, digits, dots, underscores or hyphens.').refine(value => !Object.prototype.hasOwnProperty.call(Object.prototype, value), 'Choose an ID that is not a reserved object name.');
const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[\x20-\x7e]+$/, 'Use printable English characters.');
const money = z.number().int().min(0).max(1_000_000_000).safe();
const tax = id.nullable();
const option = z.object({ id, name: text(100), pricePaise: money, taxProfileId: tax, active: z.boolean() }).strict();
const group = z.object({ id, name: text(100), required: z.boolean(), min: z.number().int().min(0).max(30), max: z.number().int().min(1).max(30), options: z.array(option).min(1).max(30) }).strict().superRefine((g, ctx) => {
  if (g.min > g.max || g.max > g.options.filter(o => o.active).length || (g.required ? g.min < 1 : g.min !== 0)) ctx.addIssue({ code: 'custom', path: ['min'], message: 'Required groups need a minimum of 1; optional groups need 0. Maximum must fit the active options.' });
});
export const catalogueSchema = z.object({
  origin: z.enum(['test', 'configured']), sourceRevision: text(100), complete: z.literal(true),
  categories: z.array(z.object({ id, name: text(100), active: z.boolean() }).strict()).min(1).max(100),
  items: z.array(z.object({ id, sourceId: id, name: text(150), categoryId: id, description: text(500).nullable(), dietary: text(100).nullable(), active: z.boolean(), sourceAvailable: z.boolean(),
    variants: z.array(z.object({ id, name: text(100), pricePaise: money, taxProfileId: tax, active: z.boolean() }).strict()).min(1).max(30),
    groups: z.array(group).max(20),
  }).strict()).min(1).max(500),
  charges: z.array(z.object({ id, name: text(100), scope: z.enum(['order', 'item']), itemIds: z.array(id).max(500), pricePaise: money, taxProfileId: tax, active: z.boolean() }).strict()).max(100),
}).strict().superRefine((c, ctx) => {
  const seen = new Set<string>(); const sources = new Set<string>();
  const unique = (value: string, path: (string | number)[]) => { if (seen.has(value)) ctx.addIssue({ code: 'custom', path, message: 'Duplicate stable ID.' }); seen.add(value); };
  c.categories.forEach((v, i) => unique(v.id, ['categories', i, 'id']));
  c.items.forEach((v, i) => {
    unique(v.id, ['items', i, 'id']);
    if (sources.has(v.sourceId)) ctx.addIssue({ code: 'custom', path: ['items', i, 'sourceId'], message: 'Duplicate source ID.' }); sources.add(v.sourceId);
    if (!c.categories.some(cat => cat.id === v.categoryId)) ctx.addIssue({ code: 'custom', path: ['items', i, 'categoryId'], message: 'Choose an existing category.' });
    if (v.active && !v.variants.some(p => p.active)) ctx.addIssue({ code: 'custom', path: ['items', i, 'variants'], message: 'An active item needs an active portion.' });
    v.variants.forEach((p, j) => unique(p.id, ['items', i, 'variants', j, 'id']));
    v.groups.forEach((g, j) => { unique(g.id, ['items', i, 'groups', j, 'id']); g.options.forEach((o, k) => unique(o.id, ['items', i, 'groups', j, 'options', k, 'id'])); });
  });
  c.charges.forEach((v, i) => { unique(v.id, ['charges', i, 'id']);
    if (new Set(v.itemIds).size !== v.itemIds.length || (v.scope === 'order' && v.itemIds.length) || v.itemIds.some(item => !c.items.some(x => x.id === item))) ctx.addIssue({ code: 'custom', path: ['charges', i, 'itemIds'], message: 'Use unique existing item IDs for item charges; order charges have no item IDs.' });
  });
});
export type Catalogue = z.infer<typeof catalogueSchema>;
export const importSchema = z.object({ expectedVersion: z.number().int().min(0).safe(), reason: text(500).min(3), catalogue: catalogueSchema }).strict();
export const availabilitySchema = z.object({ expectedVersion: z.number().int().positive().safe(), itemId: id, available: z.boolean(), reason: text(500).min(3) }).strict();
export const overrideSchema = z.object({ expectedVersion: z.number().int().positive().safe(), variantId: id, pricePaise: money.nullable(), expiresAt: z.iso.datetime({ precision: 3 }).nullable(), reason: text(500).min(3) }).strict().superRefine((v, ctx) => {
  if ((v.pricePaise === null) !== (v.expiresAt === null)) ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'A price override needs an expiry; removal has no price or expiry.' });
});
export const selectionSchema = z.object({ expectedVersion: z.number().int().positive().safe(), expectedSettingsVersion: z.number().int().min(0).safe(), itemId: id, variantId: id, expectedUnitPricePaise: money, quantity: z.number().int().min(1).max(999), optionIds: z.array(id).max(600), chargeIds: z.array(id).max(100), note: z.string().max(200).regex(/^[\x20-\x7e]*$/, 'Use printable English characters for the preparation note (maximum 200).') }).strict();
export type Selection = z.infer<typeof selectionSchema>;
export interface PriceOverride { id: string; pricePaise: number; expiresAt: string; reason: string; actorId: string; approverId: string }
export interface CatalogueState { catalogue: Catalogue; availability: Record<string, boolean>; overrides: Record<string, PriceOverride> }
export interface CatalogueView { version: number; settingsVersion: number; catalogue: Catalogue | null; availability: Record<string, boolean>; overrides: Record<string, PriceOverride>; serverTime: string; canManage: boolean; canSetAvailability: boolean; taxReady: boolean; taxProfileIds: string[]; maxLineQuantity?: number; canWriteOrders?: boolean; publication: 'not-connected'; }
export interface CatalogueValidation { valid: boolean; errors: Record<string, string>; warnings: string[] }
export interface LineSnapshot {
  catalogueVersion: number; sourceRevision: string; settingsVersion: number; origin: 'test' | 'configured';
  item: { id: string; sourceId: string; name: string }; variant: { id: string; name: string }; quantity: number; note: string;
  unitPricePaise: number; masterPricePaise: number; override: PriceOverride | null;
  taxProfile: RestaurantSettings['financial']['profiles'][number]; financial: Pick<RestaurantSettings['financial'], 'status' | 'registration' | 'priceBasis' | 'rounding' | 'roundingTie'>;
  modifiers: { id: string; groupId: string; name: string; pricePaise: number; taxProfile: RestaurantSettings['financial']['profiles'][number] }[];
  charges: { id: string; name: string; scope: 'order' | 'item'; pricePaise: number; taxProfile: RestaurantSettings['financial']['profiles'][number] }[];
}
export const sampleCatalogue = (): Catalogue => ({ origin: 'test', sourceRevision: 'TEST-local-1', complete: true,
  categories: [{ id: 'test-mains', name: 'TEST Main courses', active: true }],
  items: [{ id: 'test-biryani', sourceId: 'test-source-biryani', name: 'TEST Chicken Biryani', categoryId: 'test-mains', description: 'Synthetic menu for development review.', dietary: null, active: true, sourceAvailable: true,
    variants: [{ id: 'test-half', name: 'Half', pricePaise: 9000, taxProfileId: null, active: true }, { id: 'test-full', name: 'Full', pricePaise: 18000, taxProfileId: null, active: true }],
    groups: [{ id: 'test-preparation', name: 'Preparation', required: true, min: 1, max: 1, options: [{ id: 'test-mild', name: 'Mild', pricePaise: 0, taxProfileId: null, active: true }, { id: 'test-spicy', name: 'Spicy', pricePaise: 0, taxProfileId: null, active: true }] }, { id: 'test-extras', name: 'Extras', required: false, min: 0, max: 1, options: [{ id: 'test-egg', name: 'Extra egg', pricePaise: 2500, taxProfileId: null, active: true }] }] },
    { id: 'test-archived', sourceId: 'test-source-archived', name: 'TEST Archived dish', categoryId: 'test-mains', description: null, dietary: null, active: false, sourceAvailable: false, variants: [{ id: 'test-archived-portion', name: 'Regular', pricePaise: 5000, taxProfileId: null, active: false }], groups: [] }],
  charges: [{ id: 'test-packaging', name: 'TEST Packaging', scope: 'item', itemIds: ['test-biryani'], pricePaise: 1000, taxProfileId: null, active: true }],
});
