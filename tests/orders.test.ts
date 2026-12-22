import { test } from 'node:test';
import { beforeDayClose } from './helpers/old-schema.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate, transaction } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { bootstrapOwner, grantApproval, createStaff, login, lockSession } from '../src/server/auth.js';
import { readConfig } from '../src/server/config.js';
import { saveSettings } from '../src/server/settings.js';
import { openBusinessDay } from '../src/server/business-day.js';
import { importCatalogue, setAvailability } from '../src/server/catalogue.js';
import { mutateSession, currentSessionRoot, tableGridVersion, previewSession } from '../src/server/table-sessions.js';
import { mutateOrder, readOrder, orderRecord, previewOrderCancellation, orderOutcome, orderCursor, recordOrderDependenciesInTransaction } from '../src/server/orders.js';
import { emptySettings, type RestaurantSettings } from '../src/shared/settings-contracts.js';
import { sampleCatalogue, type Catalogue } from '../src/shared/catalogue-contracts.js';
import { emptyOrderMeta, type OrderDependencies } from '../src/shared/order-contracts.js';
import type { CommandContext } from '../src/server/db/commands.js';

const config = readConfig({ RMS_ENV: 'test' }); const credential = 'TEST-Order-Owner-42!';
function fixture(path = ':memory:', schema = 9) {
  const db = openDatabase(path); migrate(db, 'test', migrations.filter(m => m.version <= schema)); const ctx = { requestId: randomUUID(), sourceHash: 'TEST-order', now: () => '2026-10-10T10:00:00.000Z' };
  const owner = bootstrapOwner(db, config, { loginId: 'test.order-owner', displayName: 'TEST Order Owner', credential, deviceLabel: 'TEST orders' }, ctx);
  const settings = emptySettings(); settings.tables = ['a','b'].map(id => ({ id, label: `TEST ${id}`, capacity: 4, zone: null, active: true })); settings.limits.orderWriter = 'operator'; settings.limits.unsentCancellationApproval = 'none';
  settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
  const grant = (action: string, entityId: string, version: number, reason: string, amountPaise?: number) => grantApproval(db, config, owner, owner.staff.loginId, credential, { action, entityId, entityVersion: version, reason, ...(amountPaise === undefined ? {} : { amountPaise }) }, ctx);
  const save = (value: RestaurantSettings, expectedVersion: number) => { const reason = 'TEST order policy'; return saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion, settings: value, effectiveAt: null, reason, approvalToken: grant('settings.update', 'restaurant-settings', expectedVersion + 1, reason).approvalToken }, ctx); };
  save(settings, 0); const day = beforeDayClose(db, () => openBusinessDay(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { tradingDate: '2026-10-10', openingFloatPaise: 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, ctx));
  const menu = sampleCatalogue(); menu.items.forEach(item => { item.variants.forEach(v => { v.taxProfileId = 'test-zero'; }); item.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-zero'; })); }); menu.charges.forEach(c => { c.taxProfileId = 'test-zero'; }); menu.charges.push({ id: 'test-order-charge', name: 'TEST order fee', scope: 'order', itemIds: [], pricePaise: 29, taxProfileId: 'test-zero', active: true });
  const imported = (catalogue: Catalogue, expectedVersion: number) => { const reason = 'TEST order menu'; return importCatalogue(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { catalogue, expectedVersion, reason, approvalToken: grant('catalogue.import', 'catalogue', expectedVersion + 1, reason).approvalToken }, ctx); }; imported(menu, 0);
  const addition = (quantity = 2, expectedVersion = 1, expectedSettingsVersion = 1, price = 18000) => ({ intentId: randomUUID(), selection: { expectedVersion, expectedSettingsVersion, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: price, quantity, optionIds: ['test-mild','test-egg'], chargeIds: ['test-packaging'], note: 'No onion' } });
  const input = (sessionId: string | null = null) => ({ dayId: day.id, expectedSettingsVersion: 1, expectedSessionId: sessionId, expectedSessionVersion: sessionId ? currentSessionRoot(db, sessionId).version : null, kind: sessionId ? 'dine-in' as const : 'takeaway' as const, source: 'counter' as const, sourceReference: null, meta: emptyOrderMeta(), additions: [addition()], orderChargeIds: ['test-order-charge'], expectedCatalogueVersion: 1, hold: false, confirmed: true });
  const write = (op: string, payload: unknown, key = randomUUID(), approvalToken: string | null = null) => mutateOrder(db, config, owner.sessionToken, owner.csrfToken, key, op, { payload, approvalToken }, ctx);
  const detail = (id: string) => readOrder(db, config, owner.sessionToken, id, undefined, ctx);
  const base = (id: string) => { const current = detail(id); return { orderId: id, expectedVersion: current.order.version, expectedSettingsVersion: current.settingsVersion, expectedSessionId: current.session?.id ?? null, expectedSessionVersion: current.session?.version ?? null }; };
  const edit = (id: string) => ({ ...base(id), meta: detail(id).order.meta, additions: [], noteChanges: [], orderChargeIds: [], expectedCatalogueVersion: 1, hold: detail(id).order.status === 'held', reason: 'TEST accepted edit', confirmed: true });
  const cancel = (id: string, changes?: { lineId: string; quantity: number }[]) => { const operation = changes ? 'cancel-lines' : 'cancel'; const payload = { ...base(id), reason: 'TEST cancellation', ...(changes ? { changes } : {}), confirmed: true }; const preview = previewOrderCancellation(db, config, owner.sessionToken, owner.csrfToken, { operation, payload }, ctx); return { operation, payload, preview }; };
  const seat = (id = 'a') => mutateSession(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), 'seat', { payload: { dayId: day.id, expectedGridVersion: tableGridVersion(db), expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, tableIds: [id], guests: 2, assignedStaffId: null, confirmed: true }, approvalToken: null }, ctx);
  const command: CommandContext = { actorId: owner.staff.id, requestId: ctx.requestId, requestKey: randomUUID(), now: ctx.now, authorize: () => {} };
  const work = (id: string, value: Partial<OrderDependencies>) => { const d = detail(id); transaction(db, () => recordOrderDependenciesInTransaction(db, config, id, d.order.version, d.dependencyVersion, { ...d.dependencies, ...value }, command)); };
  return { db, ctx, owner, settings, menu, save, imported, addition, input, write, detail, base, edit, cancel, seat, work, command, grant, day };
}

test('accepted snapshots and exact provisional prices survive master edits; new additions revalidate', () => {
  const f = fixture(); try {
    const saved = f.write('create', f.input()); const first = f.detail(saved.orderId).order; assert.equal(first.provisionalPaise, 43029); assert.equal(first.lines[0].snapshot.quantity, 2); assert.equal(first.meta.phone, null);
    const menu = structuredClone(f.menu); menu.items[0].name = 'TEST renamed dish'; menu.items[0].variants[1].pricePaise = 20029; menu.charges[1].pricePaise = 99; f.imported(menu, 1);
    const body = { ...f.edit(saved.orderId), additions: [f.addition(1, 2, 1, 20029)], expectedCatalogueVersion: 2 }; f.write('save', body); const latest = f.detail(saved.orderId).order;
    assert.equal(latest.lines[0].snapshot.item.name, 'TEST Chicken Biryani'); assert.equal(latest.lines[0].snapshot.unitPricePaise, 18000); assert.equal(latest.lines[1].snapshot.item.name, 'TEST renamed dish'); assert.equal(latest.lines[1].snapshot.unitPricePaise, 20029); assert.equal(latest.charges[0].pricePaise, 29); assert.equal(latest.provisionalPaise, 66558);
    assert.throws(() => f.write('save', { ...f.edit(saved.orderId), additions: [f.addition()] }), /changed/); assert.throws(() => f.write('save', { ...f.edit(saved.orderId), orderChargeIds: ['test-order-charge'], expectedCatalogueVersion: 2 }), /only once/);
    setAvailability(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), { expectedVersion: 2, itemId: 'test-biryani', available: false, reason: 'TEST sold out' }, f.ctx); assert.throws(() => f.write('save', { ...f.edit(saved.orderId), additions: [f.addition(1, 3, 1, 20029)], expectedCatalogueVersion: 3 }), /unavailable/); assert.equal(orderRecord(f.db, saved.orderId).lines.length, 2);
  } finally { f.db.close(); }
});

test('strict validation rejects price/state injection and supplied malformed contact; anonymous and manual WhatsApp work', () => {
  const f = fixture(); try {
    const original = f.input(); for (const payload of [{ ...original, provisionalPaise: 1 }, { ...original, meta: { ...original.meta, phone: 'abc' } }, { ...original, additions: [{ ...original.additions[0], selection: { ...original.additions[0].selection, quantity: -1 } }] }, { ...original, additions: [{ ...original.additions[0], selection: { ...original.additions[0].selection, unitPricePaise: 1 } }] }, { ...original, expectedSessionVersion: 1 }, { ...original, kind: 'dine-in' }]) assert.throws(() => f.write('create', payload));
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM orders').get()!.n, 0);
    const saved = f.write('create', { ...original, source: 'whatsapp', sourceReference: 'TEST manually accepted message', meta: { ...original.meta, packing: 'parcel', pickupMinutes: 30, packingNote: 'Separate sauce' } }); const record = f.detail(saved.orderId).order; assert.equal(record.kind, 'takeaway'); assert.equal(record.source, 'whatsapp'); assert.equal(record.meta.customerName, null); assert.equal(record.meta.phone, null); assert.equal(record.meta.packing, 'parcel');
  } finally { f.db.close(); }
});

test('dine-in order and session work commit together; transfer/merge retain the actual original order link', () => {
  const f = fixture(':memory:', Number.MAX_SAFE_INTEGER); try {
    const a = f.seat(); const b = f.seat('b'); const saved = f.write('create', f.input(a.sessionId)); const current = f.detail(saved.orderId); assert.equal(current.session!.version, 3); assert.equal(f.db.prepare('SELECT session_id FROM session_order_refs WHERE order_id=?').get(saved.orderId)!.session_id, a.sessionId);
    const common = { expectedGridVersion: tableGridVersion(f.db), expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, sessionId: a.sessionId, expectedSessionVersion: 3, targetSessionId: b.sessionId, expectedTargetVersion: 1 }; const preview = previewSession(f.db, config, f.owner.sessionToken, f.owner.csrfToken, { ...common, action: 'merge' }, f.ctx); mutateSession(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'merge', { payload: { ...common, previewToken: preview.token, reason: 'TEST actual order merge', confirmed: true }, approvalToken: null }, f.ctx);
    assert.equal(f.detail(saved.orderId).order.sessionId, a.sessionId); assert.equal(f.detail(saved.orderId).session!.id, b.sessionId); assert.throws(() => f.write('save', { ...f.edit(saved.orderId), expectedSessionId: a.sessionId, expectedSessionVersion: 3 }), /session changed/);
    const cancel = f.cancel(saved.orderId); f.write(cancel.operation, { ...cancel.payload, previewToken: cancel.preview.token }); assert.equal(f.detail(saved.orderId).order.status, 'cancelled'); assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 2); assert.equal(f.db.prepare('SELECT payload_json FROM session_work_revisions WHERE order_id=? ORDER BY version DESC LIMIT 1').get(saved.orderId)!.payload_json!.toString().includes('"unbilledQuantity":0'), true);
  } finally { f.db.close(); }
});

test('hold/resume, optimistic edits, failed commit and exact retry never duplicate lines or references', () => {
  const f = fixture(); try {
    const body = { ...f.input(), hold: true }; const key = randomUUID(); f.db.exec("CREATE TRIGGER test_order_failure BEFORE INSERT ON audit_events WHEN NEW.action='order.create' BEGIN SELECT RAISE(ABORT,'TEST order failure'); END;"); assert.throws(() => f.write('create', body, key), /TEST order failure/); assert.equal(f.db.prepare('SELECT COUNT(*) n FROM orders').get()!.n, 0); assert.equal(orderCursor(f.db), 0);
    f.db.exec('DROP TRIGGER test_order_failure'); const saved = f.write('create', body, key); assert.deepEqual(f.write('create', body, key), saved); assert.deepEqual(orderOutcome(f.db, config, f.owner.sessionToken, key, f.ctx), saved); assert.throws(() => f.write('create', { ...body, hold: false }, key), /different data/);
    assert.equal(f.detail(saved.orderId).order.status, 'held'); f.write('resume', { ...f.base(saved.orderId), confirmed: true }); const attempt = f.edit(saved.orderId); f.write('save', { ...attempt, noteChanges: [{ lineId: f.detail(saved.orderId).order.lines[0].id, note: 'TEST changed note' }] }); assert.throws(() => f.write('save', attempt), /order changed/);
    f.write('hold', { ...f.base(saved.orderId), confirmed: true }); assert.equal(f.detail(saved.orderId).order.status, 'held'); assert.equal(f.detail(saved.orderId).dependencies.kots.length, 0); assert.equal(f.detail(saved.orderId).order.lines[0].snapshot.note, 'No onion'); assert.equal(f.detail(saved.orderId).order.lines[0].note, 'TEST changed note');
  } finally { f.db.close(); }
});

test('quantity policy is effective and adjustable; lowering it never rewrites accepted quantities', () => {
  const f = fixture(); try {
    assert.throws(() => f.write('create', { ...f.input(), additions: [f.addition(100)] }), /maximum/); const settings = structuredClone(f.settings); settings.orders = { maxLineQuantity: 150 }; f.save(settings, 1);
    const saved = f.write('create', { ...f.input(), expectedSettingsVersion: 2, additions: [f.addition(120, 1, 2)] }); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 120);
    settings.orders.maxLineQuantity = 2; f.save(settings, 2); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 120); assert.throws(() => f.write('save', { ...f.edit(saved.orderId), additions: [f.addition(3, 1, 3)] }), /maximum/);
  } finally { f.db.close(); }
});

test('cancellation approval binds exact reviewed quantities and rolls back token/history/work together', () => {
  const f = fixture(); try {
    const settings = structuredClone(f.settings); settings.limits.unsentCancellationApproval = 'owner'; f.save(settings, 1); const saved = f.write('create', { ...f.input(), expectedSettingsVersion: 2, additions: [f.addition(2, 1, 2)] }); const line = f.detail(saved.orderId).order.lines[0]; const proposed = f.cancel(saved.orderId, [{ lineId: line.id, quantity: 1 }]); const binding = proposed.preview.binding;
    const grant = f.grant(binding.action, binding.entityId, binding.entityVersion, binding.reason, binding.amountPaise); const body = { ...proposed.payload, previewToken: proposed.preview.token }; assert.throws(() => f.write('cancel-lines', body), /owner approval/);
    f.db.exec("CREATE TRIGGER test_cancel_failure BEFORE INSERT ON audit_events WHEN NEW.action='order.cancel-lines' BEGIN SELECT RAISE(ABORT,'TEST cancellation failure'); END;"); const key = randomUUID(); assert.throws(() => f.write('cancel-lines', body, key, grant.approvalToken), /TEST cancellation failure/); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 2); assert.equal(f.db.prepare('SELECT consumed_at FROM approval_grants WHERE id=?').get(grant.approvalId)!.consumed_at, null);
    f.db.exec('DROP TRIGGER test_cancel_failure'); const result = f.write('cancel-lines', body, key, grant.approvalToken); assert.deepEqual(f.write('cancel-lines', body, key, 'lost-token'), result); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 1); const audit = JSON.parse(String(f.db.prepare("SELECT details_json FROM audit_events WHERE action='order.cancel-lines'").get()!.details_json)); assert.equal(audit.approval.amountPaise, 21500); assert.equal(JSON.stringify(f.db.prepare('SELECT * FROM order_revisions').all()).includes(grant.approvalToken), false);
  } finally { f.db.close(); }
});

test('sent/allocated quantities and retained financial identities block premature amendments or whole cancellation', () => {
  const f = fixture(':memory:', Number.MAX_SAFE_INTEGER); try {
    const saved = f.write('create', f.input()); const line = f.detail(saved.orderId).order.lines[0]; f.work(saved.orderId, { evidence: 'simulation', lineFacts: [{ lineId: line.id, sentQuantity: 1, allocatedQuantity: 1 }], unresolvedKitchen: 1, kots: ['TEST-kot'], invoices: [{ id: 'TEST-invoice', number: 'TEST/PAID', balancePaise: 0 }], payments: ['TEST-payment'] });
    assert.throws(() => f.write('save', { ...f.edit(saved.orderId), noteChanges: [{ lineId: line.id, note: 'Change sent note' }] }), /kitchen amendment/);
    const invalid = f.cancel(saved.orderId, [{ lineId: line.id, quantity: 2 }]); assert.ok(invalid.preview.blockers.length); assert.throws(() => f.write(invalid.operation, { ...invalid.payload, previewToken: invalid.preview.token }), /amendment/);
    const unsent = f.cancel(saved.orderId, [{ lineId: line.id, quantity: 1 }]); f.write(unsent.operation, { ...unsent.payload, previewToken: unsent.preview.token }); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 1); const whole = f.cancel(saved.orderId); assert.ok(whole.preview.blockers.some(message => message.includes('financial'))); assert.throws(() => f.write(whole.operation, { ...whole.payload, previewToken: whole.preview.token }), /kitchen/);
    assert.throws(() => f.work(saved.orderId, { lineFacts: [] }), /explicit amendment/); assert.throws(() => f.work(saved.orderId, { invoices: [{ id: 'TEST-invoice', number: 'RENAMED', balancePaise: 0 }] }), /invoice identities/); assert.equal(f.detail(saved.orderId).order.status, 'open');
  } finally { f.db.close(); }
});

test('pending role policy, revoked replay and production reject; restart/migration preserve all earlier records', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-orders-')); const path = join(directory, 'test.sqlite'); const f = fixture(path); const body = f.input(), key = randomUUID(); const saved = f.write('create', body, key);
  try { createStaff(f.db, f.owner, { loginId: 'test.order-counter', displayName: 'TEST counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, f.ctx); const actor = login(f.db, config, { loginId: 'test.order-counter', credential: '246810', deviceLabel: 'TEST second' }, f.ctx); const opBody = f.input(); const opKey = randomUUID(); mutateOrder(f.db, config, actor.sessionToken, actor.csrfToken, opKey, 'create', { payload: opBody, approvalToken: null }, f.ctx); const setting = structuredClone(f.settings); delete setting.limits.orderWriter; f.save(setting, 1); assert.throws(() => mutateOrder(f.db, config, actor.sessionToken, actor.csrfToken, opKey, 'create', { payload: opBody, approvalToken: null }, f.ctx), /Only the owner/); assert.throws(() => mutateOrder(f.db, { ...config, environment: 'production' }, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'create', { payload: f.input(), approvalToken: null }, f.ctx), /activation/); } finally { f.db.close(); }
  const reopened = openDatabase(path); try { migrate(reopened, 'test'); assert.deepEqual(mutateOrder(reopened, config, f.owner.sessionToken, f.owner.csrfToken, key, 'create', { payload: body, approvalToken: null }, f.ctx), saved); assert.equal(orderRecord(reopened, saved.orderId).reference, saved.reference); assert.throws(() => reopened.exec('DELETE FROM order_lines'), /retained/); assert.throws(() => reopened.exec("UPDATE orders SET reference='changed'"), /immutable/); lockSession(reopened, f.owner.sessionToken, f.ctx); assert.throws(() => mutateOrder(reopened, config, f.owner.sessionToken, f.owner.csrfToken, key, 'create', { payload: body, approvalToken: null }, f.ctx), /Unlock/); } finally { reopened.close(); rmSync(directory, { recursive: true }); }
  const previous = fixture(':memory:', 8), legacy = previous.db; try { previous.seat(); const tables = ['staff','auth_sessions','settings_revisions','catalogue_revisions','business_days','active_business_day','table_sessions','table_session_revisions','table_assignments','table_session_events','audit_events','command_results']; const records = () => tables.map(table => legacy.prepare(`SELECT * FROM ${table}`).all()); const before = records(); migrate(legacy, 'test'); assert.deepEqual(records(), before); assert.equal(orderCursor(legacy), 0); } finally { legacy.close(); }
});

test('failure after actual session linking rolls back order reference, lines, work, audit and replay together', () => {
  const f = fixture(); try {
    const seated = f.seat(), before = currentSessionRoot(f.db, seated.sessionId); const body = f.input(seated.sessionId), key = randomUUID();
    f.db.exec("CREATE TRIGGER test_link_failure BEFORE INSERT ON audit_events WHEN NEW.action='order.create' BEGIN SELECT RAISE(ABORT,'TEST linked order failure'); END;"); assert.throws(() => f.write('create', body, key), /TEST linked order failure/);
    assert.deepEqual(currentSessionRoot(f.db, seated.sessionId), before); for (const table of ['orders','order_lines','order_revisions','order_events','session_order_refs','session_work_revisions']) assert.equal(f.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n, 0); assert.equal(orderOutcome(f.db, config, f.owner.sessionToken, key, f.ctx), null);
    f.db.exec('DROP TRIGGER test_link_failure'); const result = f.write('create', body, key); assert.ok(result.reference.endsWith('000001')); assert.equal(f.detail(result.orderId).session!.version, 3);
  } finally { f.db.close(); }
});

test('an approval for one line cannot cancel another line with the same quantity, price, reason and order version', () => {
  const f = fixture(); try {
    const settings = structuredClone(f.settings); settings.limits.unsentCancellationApproval = 'owner'; f.save(settings, 1);
    const saved = f.write('create', { ...f.input(), expectedSettingsVersion: 2, additions: [f.addition(2,1,2),f.addition(2,1,2)] }); const [a,b] = f.detail(saved.orderId).order.lines;
    const approved = f.cancel(saved.orderId, [{ lineId: a.id, quantity: 1 }]), wrong = f.cancel(saved.orderId, [{ lineId: b.id, quantity: 1 }]); const binding = approved.preview.binding; assert.equal(wrong.preview.provisionalPaise, approved.preview.provisionalPaise);
    const grant = f.grant(binding.action, binding.entityId, binding.entityVersion, binding.reason, binding.amountPaise); assert.throws(() => f.write('cancel-lines', { ...wrong.payload, previewToken: wrong.preview.token }, randomUUID(), grant.approvalToken), /approval/i); assert.equal(f.db.prepare('SELECT consumed_at FROM approval_grants WHERE id=?').get(grant.approvalId)!.consumed_at, null); assert.equal(f.detail(saved.orderId).order.lines[1].quantity, 2);
    f.write('cancel-lines', { ...approved.payload, previewToken: approved.preview.token }, randomUUID(), grant.approvalToken); assert.equal(f.detail(saved.orderId).order.lines[0].quantity, 1);
  } finally { f.db.close(); }
});
