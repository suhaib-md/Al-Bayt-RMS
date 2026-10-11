import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { readSession, validateCsrf, consumeApprovalInTransaction, type AuthContext } from './auth.js';
import type { Config } from './config.js';
import { AppError } from './errors.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { transaction } from './db/database.js';
import { catalogueSchema, importSchema, availabilitySchema, overrideSchema, selectionSchema, type Catalogue, type CatalogueState, type CatalogueView, type CatalogueValidation, type LineSnapshot } from '../shared/catalogue-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';

const now = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
function session(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, manage = false, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const s = readSession(db, config, token, ctx, { allowLocked: false, touch: true });
  if (s.staff.role === 'kitchen' || (manage && s.staff.role !== 'owner')) throw new AppError('FORBIDDEN', 403, manage ? 'Only the owner can maintain catalogue prices and content.' : 'The catalogue contains financial information. Use an owner or operator account.');
  return s;
}
function latest(db: DatabaseSync) {
  const row = db.prepare('SELECT * FROM catalogue_revisions ORDER BY version DESC LIMIT 1').get();
  return { version: row ? Number(row.version) : 0, state: row ? JSON.parse(String(row.payload_json)) as CatalogueState : null };
}
function settings(db: DatabaseSync, at: string) {
  const row = db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at);
  return row ? { version: Number(row.version), value: JSON.parse(String(row.payload_json)) as RestaurantSettings } : null;
}
function taxReady(db: DatabaseSync, config: Config, at: string) {
  const s = settings(db, at);
  return !!s && s.value.financial.status !== 'pending' && (config.environment !== 'production' || (s.value.origin === 'configured' && s.value.financial.status === 'approved'));
}
function canAvailability(role: string, db: DatabaseSync, at: string) { return role === 'owner' || (role === 'operator' && settings(db, at)?.value.limits.availabilityWriter === 'operator'); }
function recordExpirations(db: DatabaseSync, state: CatalogueState | null, ctx: AuthContext) {
  if (!state) return;
  const at = now(ctx);
  transaction(db, () => {
    for (const [variantId, override] of Object.entries(state.overrides)) if (override.expiresAt <= at) {
      const result = db.prepare('INSERT OR IGNORE INTO catalogue_override_expirations VALUES (?,?)').run(override.id, override.expiresAt);
      if (result.changes) appendAudit(db, { actorId: override.actorId, requestId: ctx.requestId, requestKey: override.id, authorize: () => {}, now: () => at }, { action: 'catalogue.override.expired', entityId: variantId, approverId: override.approverId, reason: `Scheduled expiry ${override.expiresAt}: ${override.reason}`.slice(0, 500) });
    }
  });
}
export function readCatalogue(db: DatabaseSync, config: Config, token: string, ctx: AuthContext): CatalogueView {
  const s = session(db, config, token, ctx); const current = latest(db); recordExpirations(db, current.state, ctx);
  return { version: current.version, settingsVersion: settings(db, now(ctx))?.version ?? 0, catalogue: current.state?.catalogue ?? null, availability: current.state?.availability ?? {}, overrides: current.state?.overrides ?? {}, serverTime: now(ctx), canManage: s.staff.role === 'owner', canSetAvailability: canAvailability(s.staff.role, db, now(ctx)), taxReady: taxReady(db, config, now(ctx)), taxProfileIds: settings(db, now(ctx))?.value.financial.profiles.map(p => p.id) ?? [], maxLineQuantity: settings(db, now(ctx))?.value.orders?.maxLineQuantity ?? 99, canWriteOrders: config.environment !== 'production' && (s.staff.role === 'owner' || settings(db, now(ctx))?.value.limits.orderWriter === 'operator'), publication: 'not-connected' };
}
function bindings(c: Catalogue) {
  const result = new Map<string, string>();
  c.categories.forEach(v => result.set(v.id, 'category'));
  c.items.forEach(v => { result.set(v.id, `item:${v.sourceId}`); v.variants.forEach(p => result.set(p.id, `variant:${v.id}`)); v.groups.forEach(g => { result.set(g.id, `group:${v.id}`); g.options.forEach(o => result.set(o.id, `option:${g.id}`)); }); });
  c.charges.forEach(v => result.set(v.id, `charge:${v.scope}`)); return result;
}
function validation(db: DatabaseSync, config: Config, raw: unknown, ctx: AuthContext): CatalogueValidation {
  const parsed = catalogueSchema.safeParse(raw); const errors: Record<string, string> = {};
  if (!parsed.success) { for (const issue of parsed.error.issues) errors[issue.path.join('.')] ??= issue.message; return { valid: false, errors, warnings: [] }; }
  const c = parsed.data; const previous = latest(db).state?.catalogue;
  if (config.environment === 'production' && c.origin === 'test') errors.origin = 'Test catalogue cannot be imported in production.';
  if (previous) {
    const nextBindings = bindings(c);
    for (const [id, binding] of bindings(previous)) if (nextBindings.get(id) !== binding) errors[`records.${id}`] = 'Retain this stable ID and parent/source mapping. Archive records instead of omitting or replacing them.';
  }
  const profileIds = new Set(settings(db, now(ctx))?.value.financial.profiles.map(p => p.id) ?? []);
  const checkTax = (taxId: string | null, path: string) => { if (taxId !== null && !profileIds.has(taxId)) errors[path] = 'Tax profile is not present in current effective restaurant settings.'; };
  c.items.forEach((item, i) => { item.variants.forEach((v, j) => checkTax(v.taxProfileId, `items.${i}.variants.${j}.taxProfileId`)); item.groups.forEach((g, j) => g.options.forEach((o, k) => checkTax(o.taxProfileId, `items.${i}.groups.${j}.options.${k}.taxProfileId`))); });
  c.charges.forEach((v, i) => checkTax(v.taxProfileId, `charges.${i}.taxProfileId`));
  const warnings = [ ...(c.origin === 'test' ? ['Synthetic catalogue: replace with confirmed client values before activation.'] : []), ...(!taxReady(db, config, now(ctx)) || c.items.some(i => i.variants.some(v => v.taxProfileId === null)) ? ['Tax configuration is pending. Affected selections cannot be accepted.'] : []), 'Website publication is not connected. Local availability and overrides stay local.' ];
  return { valid: !Object.keys(errors).length, errors, warnings };
}
export function validateCatalogue(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext) { session(db, config, token, ctx, true, csrf); return validation(db, config, raw, ctx); }
function parse<S extends z.ZodType>(schema: S, raw: unknown): z.infer<S> {
  const p = schema.safeParse(raw); if (p.success) return p.data;
  const fields: Record<string, string> = {}; p.error.issues.forEach(issue => { fields[issue.path.join('.')] ??= issue.message; });
  throw new AppError('INVALID_CATALOGUE', 422, 'Check the highlighted catalogue fields.', false, undefined, fields);
}
function command(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, actorId: string, key: string, manage: boolean): CommandContext {
  return { actorId, requestId: ctx.requestId, requestKey: key, now: () => now(ctx), id: ctx.id, authorize: () => { session(db, config, token, ctx, manage); } };
}
function write(db: DatabaseSync, state: CatalogueState, version: number, cmd: CommandContext, action: string, reason: string, approval?: { approverId: string; approvalId: string; action: string; amountPaise: number | null }) {
  const id = cmd.id?.() ?? randomUUID(); db.prepare('INSERT INTO catalogue_revisions VALUES (?,?,?,?,?,?,?,1)').run(id, version, cmd.now!(), cmd.actorId, action, reason, JSON.stringify(state));
  appendAudit(db, cmd, { action, entityId: id, reason, ...(approval ? { approverId: approval.approverId, approval: { approvalId: approval.approvalId, action: approval.action, entityVersion: version, amountPaise: approval.amountPaise } } : {}) }); return { version, revisionId: id };
}
function version(db: DatabaseSync, expected: number) { const c = latest(db); if (c.version !== expected) throw new AppError('VERSION_CONFLICT', 409, 'The catalogue changed. Reload and review before saving.'); return c; }
export function importCatalogue(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, raw: unknown, ctx: AuthContext) {
  const s = session(db, config, token, ctx, true, csrf);
  const { approvalToken, ...input } = parse(z.object({ ...importSchema.shape, approvalToken: z.string().min(1).max(128) }).strict(), raw);
  const cmd = command(db, config, token, ctx, s.staff.id, key, true);
  return executeCommand(db, cmd, 'catalogue.import', importSchema, input, p => {
    const c = version(db, p.expectedVersion); const report = validation(db, config, p.catalogue, ctx);
    if (!report.valid) throw new AppError('INVALID_CATALOGUE', 422, 'Import rejected. The previous catalogue is unchanged.', false, undefined, report.errors);
    const grant = consumeApprovalInTransaction(db, approvalToken, s.staff.id, { action: 'catalogue.import', entityId: 'catalogue', entityVersion: p.expectedVersion + 1, reason: p.reason }, ctx);
    return write(db, { catalogue: p.catalogue, availability: c.state?.availability ?? {}, overrides: c.state?.overrides ?? {} }, p.expectedVersion + 1, cmd, 'catalogue.imported', p.reason, { ...grant, action: 'catalogue.import', amountPaise: null });
  });
}
export function setAvailability(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, raw: unknown, ctx: AuthContext) {
  const s = session(db, config, token, ctx, false, csrf); const input = parse(availabilitySchema, raw);
  const cmd = command(db, config, token, ctx, s.staff.id, key, false);
  const authorize = cmd.authorize; cmd.authorize = () => { authorize(); if (!canAvailability(s.staff.role, db, now(ctx))) throw new AppError('FORBIDDEN', 403, 'Availability changes are reserved for the owner until the permission policy allows operators.'); };
  return executeCommand(db, cmd, 'catalogue.availability', availabilitySchema, input, p => {
    const c = version(db, p.expectedVersion); if (!c.state?.catalogue.items.some(i => i.id === p.itemId && i.active)) throw new AppError('ITEM_ARCHIVED', 422, 'Only active items can change availability.');
    const state = c.state; state.availability[p.itemId] = p.available;
    return write(db, state, c.version + 1, cmd, 'catalogue.availability.updated', p.reason);
  });
}
export function setOverride(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, raw: unknown, ctx: AuthContext) {
  const s = session(db, config, token, ctx, true, csrf);
  // Parse secrets separately: approval tokens never enter persisted command payloads/results.
  const envelope = parse(z.object({ expectedVersion: z.unknown(), variantId: z.unknown(), pricePaise: z.unknown(), expiresAt: z.unknown(), reason: z.unknown(), approvalToken: z.string().min(1).max(128) }).strict(), raw);
  const { approvalToken, ...rest } = envelope; const input = parse(overrideSchema, rest); const cmd = command(db, config, token, ctx, s.staff.id, key, true);
  return executeCommand(db, cmd, 'catalogue.override', overrideSchema, input, p => {
    const c = version(db, p.expectedVersion); const item = c.state?.catalogue.items.find(i => i.variants.some(v => v.id === p.variantId));
    const variant = item?.variants.find(v => v.id === p.variantId);
    if (!item || !c.state) throw new AppError('NOT_FOUND', 404, 'Catalogue portion not found.');
    if (p.pricePaise !== null && (!item.active || !variant?.active)) throw new AppError('ITEM_ARCHIVED', 422, 'Choose an active portion of an active item.');
    if (p.expiresAt && (p.expiresAt <= now(ctx) || new Date(p.expiresAt).toISOString() !== p.expiresAt)) throw new AppError('INVALID_EXPIRY', 422, 'Choose a future override expiry.');
    if (p.pricePaise === null && !c.state.overrides[p.variantId]) throw new AppError('NOT_FOUND', 404, 'No local override exists for this portion.');
    const grant = consumeApprovalInTransaction(db, approvalToken, s.staff.id, { action: 'catalogue.override', entityId: p.variantId, entityVersion: p.expectedVersion + 1, ...(p.pricePaise === null ? {} : { amountPaise: p.pricePaise }), reason: p.reason }, ctx);
    if (p.pricePaise === null) delete c.state.overrides[p.variantId];
    else c.state.overrides[p.variantId] = { id: randomUUID(), pricePaise: p.pricePaise, expiresAt: p.expiresAt!, reason: p.reason, actorId: s.staff.id, approverId: grant.approverId };
    return write(db, c.state, c.version + 1, cmd, p.pricePaise === null ? 'catalogue.override.removed' : 'catalogue.override.set', p.reason, { ...grant, action: 'catalogue.override', amountPaise: p.pricePaise });
  });
}
/** P07 must call this inside its order-write transaction; this function never writes an order. */
export function snapshotSelection(db: DatabaseSync, config: Config, raw: unknown, at: string): LineSnapshot {
  const p = parse(selectionSchema, raw); const c = version(db, p.expectedVersion); const cat = c.state?.catalogue;
  const item = cat?.items.find(i => i.id === p.itemId); const variant = item?.variants.find(v => v.id === p.variantId);
  if (!item?.active || !variant?.active || !cat?.categories.some(g => g.id === item.categoryId && g.active)) throw new AppError('ITEM_ARCHIVED', 422, 'This item or portion is archived. Choose an active item.');
  if (!(c.state!.availability[item.id] ?? item.sourceAvailable)) throw new AppError('ITEM_UNAVAILABLE', 409, 'This item became unavailable. Review the selection.');
  const o = c.state!.overrides[variant.id]; const override = o && o.expiresAt > at ? o : null; const price = override?.pricePaise ?? variant.pricePaise;
  if (price !== p.expectedUnitPricePaise) throw new AppError('PRICE_CHANGED', 409, 'The price changed. Review the current portion price.');
  const s = settings(db, at);
  if (p.quantity > (s?.value.orders?.maxLineQuantity ?? 99)) throw new AppError('QUANTITY_LIMIT', 422, 'Quantity exceeds the current maximum per line.');
  if (s && s.version !== p.expectedSettingsVersion) throw new AppError('CONFIGURATION_CHANGED', 409, 'Restaurant settings changed. Reload and review the current tax configuration.');
  if (!s || !taxReady(db, config, at) || (config.environment === 'production' && cat!.origin === 'test')) throw new AppError('TAX_UNCONFIGURED', 422, 'Validated tax configuration is required before accepting a selection.');
  const profile = (id: string | null) => { const found = s.value.financial.profiles.find(t => t.id === id); if (!found) throw new AppError('TAX_UNCONFIGURED', 422, 'Choose an explicit current tax profile for each portion, extra and charge.'); return found; };
  if (new Set(p.optionIds).size !== p.optionIds.length || new Set(p.chargeIds).size !== p.chargeIds.length) throw new AppError('INVALID_SELECTION', 422, 'Select each extra and charge only once.');
  const modifiers: LineSnapshot['modifiers'] = [];
  for (const g of item.groups) {
    const options = g.options.filter(o => p.optionIds.includes(o.id));
    if (options.length < g.min || options.length > g.max || options.some(o => !o.active)) throw new AppError('INVALID_SELECTION', 422, `${g.name}: choose ${g.min} to ${g.max} active options.`);
    modifiers.push(...options.map(o => ({ id: o.id, groupId: g.id, name: o.name, pricePaise: o.pricePaise, taxProfile: profile(o.taxProfileId) })));
  }
  if (modifiers.length !== p.optionIds.length) throw new AppError('INVALID_SELECTION', 422, 'An extra does not belong to this item.');
  const charges = p.chargeIds.map(id => { const charge = cat!.charges.find(ch => ch.id === id && ch.active && (ch.scope === 'order' || !ch.itemIds.length || ch.itemIds.includes(item.id))); if (!charge) throw new AppError('INVALID_SELECTION', 422, 'A charge is archived or does not apply to this item.'); return { id: charge.id, name: charge.name, scope: charge.scope, pricePaise: charge.pricePaise, taxProfile: profile(charge.taxProfileId) }; });
  const { status, registration, priceBasis, rounding, roundingTie } = s.value.financial;
  return structuredClone({ catalogueVersion: c.version, sourceRevision: cat!.sourceRevision, settingsVersion: s.version, origin: cat!.origin, item: { id: item.id, sourceId: item.sourceId, name: item.name }, variant: { id: variant.id, name: variant.name }, quantity: p.quantity, note: p.note, unitPricePaise: price, masterPricePaise: variant.pricePaise, override, taxProfile: profile(variant.taxProfileId), financial: { status, registration, priceBasis, rounding, roundingTie }, modifiers, charges });
}
export function previewSelection(db: DatabaseSync, config: Config, token: string, csrf: string, raw: unknown, ctx: AuthContext) {
  session(db, config, token, ctx, false, csrf); const c = latest(db); recordExpirations(db, c.state, ctx);
  return snapshotSelection(db, config, raw, now(ctx));
}
export function catalogueHistory(db: DatabaseSync, config: Config, token: string, before: number | undefined, ctx: AuthContext) {
  session(db, config, token, ctx, true); const rows = db.prepare('SELECT version,created_at,action,reason FROM catalogue_revisions WHERE (? IS NULL OR version<?) ORDER BY version DESC LIMIT 21').all(before ?? null, before ?? null);
  return { revisions: rows.slice(0, 20).map(r => ({ version: Number(r.version), createdAt: String(r.created_at), action: String(r.action), reason: String(r.reason) })), beforeVersion: rows.length > 20 ? Number(rows[19].version) : null };
}

/** P07 calls only inside the order command; order charges are snapshotted once, independently of line quantities. */
export function snapshotOrderCharges(db: DatabaseSync, config: Config, ids: string[], catalogueVersion: number, settingsVersion: number, at: string) {
  if (!ids.length) return [];
  const c = version(db, catalogueVersion), s = settings(db, at);
  if (!s || s.version !== settingsVersion || !taxReady(db, config, at) || (config.environment === 'production' && c.state?.catalogue.origin === 'test')) throw new AppError('TAX_UNCONFIGURED', 422, 'Review the current tax configuration before adding charges.');
  const { status, registration, priceBasis, rounding, roundingTie } = s.value.financial;
  return ids.map(id => {
    const charge = c.state?.catalogue.charges.find(ch => ch.id === id && ch.scope === 'order' && ch.active);
    const profile = s.value.financial.profiles.find(p => p.id === charge?.taxProfileId);
    if (!charge || !profile) throw new AppError('INVALID_SELECTION', 422, 'Choose an active order charge with a current tax profile.');
    return structuredClone({ id: charge.id, name: charge.name, scope: 'order' as const, pricePaise: charge.pricePaise, taxProfile: profile, catalogueVersion, settingsVersion, financial: { status, registration, priceBasis, rounding, roundingTie }, origin: c.state!.catalogue.origin });
  });
}
