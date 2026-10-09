import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate, transaction } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import { bootstrapOwner, createStaff, grantApproval, login, revokeStaffSessions } from '../src/server/auth.js';
import { saveSettings } from '../src/server/settings.js';
import { readCatalogue, validateCatalogue, importCatalogue, setAvailability, setOverride, snapshotSelection, previewSelection, catalogueHistory } from '../src/server/catalogue.js';
import { sampleCatalogue, catalogueSchema, type Catalogue } from '../src/shared/catalogue-contracts.js';
import { emptySettings } from '../src/shared/settings-contracts.js';
import { migrations } from '../src/server/db/migrations.js';

const credential = 'TEST-Catalogue-Owner-42!';
const config = readConfig({ RMS_ENV: 'test' });
function fixture(path = ':memory:', withTax = true) {
  const db = openDatabase(path); migrate(db, 'test'); const clock = { value: '2026-10-03T10:00:00.000Z' };
  const ctx = { requestId: randomUUID(), sourceHash: 'TEST-catalogue-source', now: () => clock.value };
  const owner = bootstrapOwner(db, config, { loginId: 'test.catalogue-owner', displayName: 'TEST Catalogue Owner', credential, deviceLabel: 'TEST catalogue' }, ctx);
  const approval = (action: string, entityId: string, version: number, reason: string, amountPaise?: number) => grantApproval(db, config, owner, owner.staff.loginId, credential, { action, entityId, entityVersion: version, reason, ...(amountPaise === undefined ? {} : { amountPaise }) }, ctx).approvalToken;
  const settings = emptySettings(); settings.limits.availabilityWriter = 'owner';
  settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST explicit zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
  if (withTax) saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: 0, effectiveAt: null, reason: 'TEST tax configuration', settings, approvalToken: approval('settings.update', 'restaurant-settings', 1, 'TEST tax configuration') }, ctx);
  const menu = sampleCatalogue(); menu.items.forEach(i => { i.variants.forEach(v => { v.taxProfileId = 'test-zero'; }); i.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-zero'; })); }); menu.charges.forEach(c => { c.taxProfileId = 'test-zero'; });
  const importInput = (catalogue: Catalogue, expectedVersion: number) => ({ catalogue, expectedVersion, reason: 'TEST catalogue import', approvalToken: approval('catalogue.import', 'catalogue', expectedVersion + 1, 'TEST catalogue import') });
  const save = (catalogue = menu, expectedVersion = 0) => { const input = importInput(catalogue, expectedVersion); const key = randomUUID(); return { input, key, result: () => importCatalogue(db, config, owner.sessionToken, owner.csrfToken, key, input, ctx) }; };
  const selection = (expectedVersion = 1) => ({ expectedVersion, expectedSettingsVersion: 1, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 2, optionIds: ['test-mild', 'test-egg'], chargeIds: ['test-packaging'], note: 'No onion' });
  const overrideInput = (expectedVersion: number, pricePaise: number | null = 19029, expiresAt: string | null = '2026-10-03T10:01:00.000Z') => ({ expectedVersion, variantId: 'test-full', pricePaise, expiresAt, reason: 'TEST emergency price', approvalToken: approval('catalogue.override', 'test-full', expectedVersion + 1, 'TEST emergency price', pricePaise ?? undefined) });
  return { db, ctx, clock, owner, menu, settings, approval, save, selection, overrideInput };
}

test('catalogue validation reports duplicate IDs, missing English fields, prices, mappings and modifier boundaries', () => {
  const f = fixture(); try {
    assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).version, 0);
    assert.equal(validateCatalogue(f.db, config, f.owner.sessionToken, f.owner.csrfToken, f.menu, f.ctx).valid, true);
    const mutations: ((c: Catalogue) => void)[] = [c => { c.items[0].name = ''; }, c => { c.items[0].name = 'Arabic \u0627'; }, c => { c.items[0].variants[0].pricePaise = -1; }, c => { c.items[0].variants[0].pricePaise = 1.5; }, c => { c.items[0].variants[0].id = c.items[0].id; }, c => { c.items[1].sourceId = c.items[0].sourceId; }, c => { c.items[0].categoryId = 'missing'; }, c => { c.items[0].variants = []; }, c => { c.items[0].groups[0].min = 0; }, c => { c.items[0].groups[1].min = 1; }, c => { c.items[0].groups[0].max = 3; }, c => { c.charges[0].itemIds = ['missing']; }, c => { c.items[0].variants[0].taxProfileId = 'missing'; }];
    for (const mutation of mutations) { const c = structuredClone(f.menu); mutation(c); const report = validateCatalogue(f.db, config, f.owner.sessionToken, f.owner.csrfToken, c, f.ctx); assert.equal(report.valid, false); assert.ok(Object.keys(report.errors).length); }
    const reserved = structuredClone(f.menu); reserved.items[0].id = 'constructor'; assert.equal(catalogueSchema.safeParse(reserved).success, false);
    const zero = structuredClone(f.menu); zero.items[0].variants[0].pricePaise = 0; assert.ok(catalogueSchema.safeParse(zero).success);
    assert.equal(validateCatalogue(f.db, config, f.owner.sessionToken, f.owner.csrfToken, { ...f.menu, complete: false }, f.ctx).valid, false);
  } finally { f.db.close(); }
});

test('imports are atomic, approved, idempotent and retain stable IDs and source ownership', () => {
  const f = fixture(); try {
    const first = f.save(); const saved = first.result(); assert.equal(saved.version, 1); assert.deepEqual(first.result(), saved);
    assert.throws(() => importCatalogue(f.db, config, f.owner.sessionToken, f.owner.csrfToken, first.key, { ...first.input, reason: 'TEST altered intent' }, f.ctx), /different data/);
    const next = structuredClone(f.menu); next.items[0].variants[1].pricePaise = 20029; const second = f.save(next, 1); assert.equal(second.result().version, 2);
    const missing = structuredClone(next); missing.items.pop(); const fail = f.save(missing, 2); assert.throws(fail.result, /Import rejected/);
    assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).version, 2);
    const grant = f.db.prepare('SELECT consumed_at FROM approval_grants WHERE entity_version=3 ORDER BY created_at DESC LIMIT 1').get()!; assert.equal(grant.consumed_at, null);
    const remapped = structuredClone(next); remapped.items[0].sourceId = 'different-source'; assert.equal(validateCatalogue(f.db, config, f.owner.sessionToken, f.owner.csrfToken, remapped, f.ctx).valid, false);
    assert.throws(() => f.db.prepare("UPDATE catalogue_revisions SET reason='altered'").run(), /immutable/);
    assert.throws(() => f.db.prepare('DELETE FROM catalogue_revisions').run(), /append-only/);
    const persisted = JSON.stringify(f.db.prepare('SELECT * FROM catalogue_revisions').all()) + JSON.stringify(f.db.prepare('SELECT * FROM command_results').all()) + JSON.stringify(f.db.prepare('SELECT * FROM audit_events').all());
    assert.equal(persisted.includes(credential), false); assert.equal(persisted.includes(second.input.approvalToken), false);
  } finally { f.db.close(); }
});

test('approval, revision and audit roll back together on an import persistence failure', () => {
  const f = fixture(); try {
    const first = f.save(); f.db.exec("CREATE TRIGGER test_audit_failure BEFORE INSERT ON audit_events WHEN NEW.action='catalogue.imported' BEGIN SELECT RAISE(ABORT,'TEST audit failure'); END;");
    assert.throws(first.result, /TEST audit failure/); assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).version, 0);
    assert.equal(f.db.prepare("SELECT consumed_at FROM approval_grants WHERE action='catalogue.import'").get()!.consumed_at, null);
    assert.equal(Number(f.db.prepare('SELECT count(*) n FROM command_results WHERE request_key=?').get(first.key)!.n), 0);
    f.db.exec('DROP TRIGGER test_audit_failure'); assert.equal(first.result().version, 1);
  } finally { f.db.close(); }
});

test('all selection boundaries are server validated: explicit portion, required modifiers, notes and charges', () => {
  const f = fixture(); try {
    f.save().result(); const input = f.selection(); const saved = transaction(f.db, () => snapshotSelection(f.db, config, input, f.clock.value));
    assert.equal(saved.unitPricePaise, 18000); assert.equal(saved.modifiers[1].pricePaise, 2500); assert.equal(saved.charges[0].pricePaise, 1000); assert.equal(saved.note, 'No onion');
    assert.equal(snapshotSelection(f.db, config, { ...input, chargeIds: [] }, f.clock.value).charges.length, 0);
    const failures = [{ variantId: '' }, { variantId: 'test-archived-portion' }, { quantity: 0 }, { quantity: 1.2 }, { quantity: 100 }, { optionIds: [] }, { optionIds: ['test-mild', 'test-spicy'] }, { optionIds: ['test-mild', 'test-mild'] }, { optionIds: ['test-mild', 'unknown'] }, { chargeIds: ['unknown'] }, { chargeIds: ['test-packaging', 'test-packaging'] }, { note: '\nUnsupported' }, { note: 'x'.repeat(201) }, { expectedUnitPricePaise: 17999 }];
    for (const change of failures) assert.throws(() => snapshotSelection(f.db, config, { ...input, ...change }, f.clock.value));
    assert.equal(snapshotSelection(f.db, config, { ...input, note: 'x'.repeat(200), quantity: 99 }, f.clock.value).note.length, 200);
  } finally { f.db.close(); }
});

test('availability races, archives and changed master prices never mutate accepted snapshots', () => {
  const f = fixture(); try {
    f.save().result(); const original = snapshotSelection(f.db, config, f.selection(), f.clock.value); const serialized = JSON.stringify(original);
    const availability = { expectedVersion: 1, itemId: 'test-biryani', available: false, reason: 'TEST sold out' }; const key = randomUUID();
    setAvailability(f.db, config, f.owner.sessionToken, f.owner.csrfToken, key, availability, f.ctx);
    assert.deepEqual(setAvailability(f.db, config, f.owner.sessionToken, f.owner.csrfToken, key, availability, f.ctx).version, 2);
    assert.throws(() => snapshotSelection(f.db, config, f.selection(), f.clock.value), /changed/);
    assert.throws(() => snapshotSelection(f.db, config, f.selection(2), f.clock.value), /unavailable/);
    const source = structuredClone(f.menu); source.sourceRevision = 'TEST-source-2'; source.items[0].variants[1].pricePaise = 23000; f.save(source, 2).result();
    const view = readCatalogue(f.db, config, f.owner.sessionToken, f.ctx); assert.equal(view.availability['test-biryani'], false);
    setAvailability(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), { ...availability, expectedVersion: 3, available: true }, f.ctx);
    source.items[0].active = false; f.save(source, 4).result(); assert.throws(() => snapshotSelection(f.db, config, { ...f.selection(5), expectedUnitPricePaise: 23000 }, f.clock.value), /archived/);
    assert.equal(JSON.stringify(original), serialized); assert.equal(original.sourceRevision, 'TEST-local-1'); assert.equal(original.unitPricePaise, 18000);
    assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).catalogue!.items[0].name, original.item.name);
  } finally { f.db.close(); }
});

test('local price overrides need exact fresh approvals, preserve master price and expire deterministically with audit', () => {
  const f = fixture(); try {
    f.save().result(); const override = f.overrideInput(1); const key = randomUUID();
    assert.throws(() => setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, key, { ...override, pricePaise: 19999 }, f.ctx), /fresh approval/);
    assert.equal(setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, key, override, f.ctx).version, 2);
    assert.equal(setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, key, override, f.ctx).version, 2);
    const snapshot = snapshotSelection(f.db, config, { ...f.selection(2), expectedUnitPricePaise: 19029 }, f.clock.value); assert.equal(snapshot.masterPricePaise, 18000); assert.equal(snapshot.override!.reason, override.reason);
    f.clock.value = '2026-10-03T10:01:00.000Z'; assert.throws(() => snapshotSelection(f.db, config, { ...f.selection(2), expectedUnitPricePaise: 19029 }, f.clock.value), /price changed/);
    assert.equal(snapshotSelection(f.db, config, f.selection(2), f.clock.value).override, null);
    readCatalogue(f.db, config, f.owner.sessionToken, f.ctx); readCatalogue(f.db, config, f.owner.sessionToken, f.ctx);
    assert.equal(Number(f.db.prepare("SELECT count(*) n FROM audit_events WHERE action='catalogue.override.expired'").get()!.n), 1);
    assert.equal(snapshot.unitPricePaise, 19029);
    const remove = f.overrideInput(2, null, null); assert.equal(setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), remove, f.ctx).version, 3);
    assert.deepEqual(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).overrides, {});
    const old = f.overrideInput(3); assert.throws(() => setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), old, f.ctx), /future/);
  } finally { f.db.close(); }
});

test('server enforces owner maintenance, configured operator availability, CSRF and revoked replay', () => {
  const f = fixture(); try {
    const first = f.save(); first.result();
    const operatorRecord = createStaff(f.db, f.owner, { loginId: 'test.catalogue-counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, f.ctx);
    const kitchenRecord = createStaff(f.db, f.owner, { loginId: 'test.catalogue-kitchen', displayName: 'TEST Kitchen', role: 'kitchen', credentialKind: 'pin', credential: '135790' }, f.ctx);
    const operator = login(f.db, config, { loginId: operatorRecord.loginId, credential: '246810', deviceLabel: 'TEST counter' }, f.ctx);
    const kitchen = login(f.db, config, { loginId: kitchenRecord.loginId, credential: '135790', deviceLabel: 'TEST kitchen' }, f.ctx);
    assert.equal(readCatalogue(f.db, config, operator.sessionToken, f.ctx).canManage, false);
    assert.throws(() => readCatalogue(f.db, config, kitchen.sessionToken, f.ctx), /financial information/);
    assert.throws(() => catalogueHistory(f.db, config, operator.sessionToken, undefined, f.ctx), /Only the owner/);
    assert.throws(() => importCatalogue(f.db, config, operator.sessionToken, operator.csrfToken, randomUUID(), first.input, f.ctx), /Only the owner/);
    const payload = { expectedVersion: 1, itemId: 'test-biryani', available: false, reason: 'TEST operator sold out' };
    assert.throws(() => setAvailability(f.db, config, operator.sessionToken, operator.csrfToken, randomUUID(), payload, f.ctx), /reserved for the owner/);
    assert.throws(() => previewSelection(f.db, config, operator.sessionToken, 'wrong', f.selection(), f.ctx), /Refresh/);
    f.settings.limits.availabilityWriter = 'operator'; saveSettings(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), { expectedVersion: 1, effectiveAt: null, reason: 'TEST operator availability', settings: f.settings, approvalToken: f.approval('settings.update', 'restaurant-settings', 2, 'TEST operator availability') }, f.ctx);
    const key = randomUUID(); setAvailability(f.db, config, operator.sessionToken, operator.csrfToken, key, payload, f.ctx);
    revokeStaffSessions(f.db, f.owner, operator.staff.id, 'TEST revoke', f.ctx);
    assert.throws(() => setAvailability(f.db, config, operator.sessionToken, operator.csrfToken, key, payload, f.ctx));
  } finally { f.db.close(); }
});

test('pending and changed tax references disable acceptance; test data cannot become production configuration', () => {
  const f = fixture(':memory:', false); try {
    const c = sampleCatalogue(); f.save(c).result(); assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).taxReady, false);
    assert.throws(() => snapshotSelection(f.db, config, f.selection(), f.clock.value), /tax configuration/);
    assert.equal(validateCatalogue(f.db, { ...config, environment: 'production' }, f.owner.sessionToken, f.owner.csrfToken, c, f.ctx).valid, false);
  } finally { f.db.close(); }
  const g = fixture(); try {
    g.save().result(); const snapshot = snapshotSelection(g.db, config, g.selection(), g.clock.value);
    g.settings.financial.profiles = []; saveSettings(g.db, config, g.owner.sessionToken, g.owner.csrfToken, randomUUID(), { expectedVersion: 1, effectiveAt: null, reason: 'TEST removed tax reference', settings: g.settings, approvalToken: g.approval('settings.update', 'restaurant-settings', 2, 'TEST removed tax reference') }, g.ctx);
    assert.throws(() => snapshotSelection(g.db, config, g.selection(), g.clock.value), /settings changed/);
    assert.throws(() => snapshotSelection(g.db, config, { ...g.selection(), expectedSettingsVersion: 2 }, g.clock.value), /explicit current tax profile/);
    assert.equal(snapshot.taxProfile.id, 'test-zero'); assert.equal(snapshot.settingsVersion, 1);
    assert.throws(() => snapshotSelection(g.db, { ...config, environment: 'production' }, { ...g.selection(), expectedSettingsVersion: 2 }, g.clock.value), /tax configuration/);
  } finally { g.db.close(); }
});

test('catalogue revisions and command results survive reopening without mutating legacy menu rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-catalogue-')); const path = join(dir, 'catalogue.sqlite'); const f = fixture(path);
  try {
    f.db.prepare('INSERT INTO menu_items(id,english_name,category) VALUES (?,?,?)').run('legacy-test', 'TEST legacy', 'TEST category');
    f.save().result(); f.db.close(); const db = openDatabase(path);
    try { migrate(db, 'test'); assert.equal(Number(db.prepare('SELECT max(version) v FROM catalogue_revisions').get()!.v), 1); assert.equal(db.prepare('SELECT english_name FROM menu_items WHERE id=?').get('legacy-test')!.english_name, 'TEST legacy'); assert.equal(Number(db.prepare('SELECT count(*) n FROM command_results').get()!.n), 2); } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('alternate modifier bounds, explicit order charges and source refresh preserve local override authority', () => {
  const f = fixture(); try {
    const c = structuredClone(f.menu); c.items[0].groups[0].min = 2; c.items[0].groups[0].max = 2;
    c.charges.push({ id: 'test-order-charge', name: 'TEST order packaging', scope: 'order', itemIds: [], pricePaise: 29, taxProfileId: 'test-zero', active: true });
    f.save(c).result(); assert.throws(() => snapshotSelection(f.db, config, f.selection(), f.clock.value), /choose 2 to 2/);
    const selected = snapshotSelection(f.db, config, { ...f.selection(), optionIds: ['test-mild', 'test-spicy'], chargeIds: ['test-order-charge'] }, f.clock.value); assert.equal(selected.charges[0].scope, 'order'); assert.equal(selected.charges[0].pricePaise, 29);
    setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), f.overrideInput(1), f.ctx);
    c.sourceRevision = 'TEST-updated-master'; c.items[0].variants[1].pricePaise = 21029; f.save(c, 2).result();
    const view = readCatalogue(f.db, config, f.owner.sessionToken, f.ctx); assert.equal(view.overrides['test-full'].pricePaise, 19029); assert.equal(view.catalogue!.items[0].variants[1].pricePaise, 21029);
    const pending = f.save(c, 3); f.clock.value = '2026-10-03T10:02:01.000Z'; assert.throws(pending.result, /fresh approval/);
    assert.equal(readCatalogue(f.db, config, f.owner.sessionToken, f.ctx).version, 3);
  } finally { f.db.close(); }
});

test('migration 5 to 6 preserves existing settings, menu and audit records', () => {
  const db = openDatabase(':memory:'); try {
    migrate(db, 'test', migrations.filter(m => m.version <= 5));
    db.prepare('INSERT INTO staff(id,display_name,role,credential_hash) VALUES (?,?,?,?)').run('test-migration-owner', 'TEST migration owner', 'owner', 'TEST fixture only');
    db.prepare('INSERT INTO settings_revisions VALUES (?,?,?,?,?,?,?,?,?)').run('test-settings', 1, '2026-10-03T10:00:00.000Z', '2026-10-03T10:00:00.000Z', 'test-migration-owner', 'test-migration-owner', 'TEST settings', JSON.stringify(emptySettings()), 1);
    db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,request_id,details_json) VALUES (?,?,?,?,?,?)').run('test-audit', 'test-migration-owner', 'test.retained', 'test-settings', 'TEST-request', '{}');
    db.prepare('INSERT INTO menu_items(id,english_name,category) VALUES (?,?,?)').run('test-retained', 'TEST retained', 'TEST'); migrate(db, 'test', migrations.filter(m => m.version <= 6));
    assert.equal(db.prepare('SELECT english_name FROM menu_items').get()!.english_name, 'TEST retained'); assert.equal(Number(db.prepare('SELECT max(version) v FROM schema_migrations').get()!.v), 6);
    assert.equal(db.prepare('SELECT reason FROM settings_revisions').get()!.reason, 'TEST settings'); assert.equal(db.prepare('SELECT action FROM audit_events').get()!.action, 'test.retained');
  } finally { db.close(); }
});

test('owner can remove a retained override after archive without reactivating the item or portion', () => {
  const f = fixture(); try {
    f.save().result(); setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), f.overrideInput(1), f.ctx);
    const archived = structuredClone(f.menu); archived.items[0].active = false; archived.items[0].variants[1].active = false; f.save(archived, 2).result();
    assert.throws(() => setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), f.overrideInput(3), f.ctx), /active portion/);
    const removal = f.overrideInput(3, null, null); assert.equal(setOverride(f.db, config, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), removal, f.ctx).version, 4);
    const view = readCatalogue(f.db, config, f.owner.sessionToken, f.ctx); assert.deepEqual(view.overrides, {}); assert.equal(view.catalogue!.items[0].active, false); assert.equal(view.catalogue!.items[0].variants[1].active, false);
  } finally { f.db.close(); }
});
