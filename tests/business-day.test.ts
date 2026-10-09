import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { readConfig } from '../src/server/config.js';
import { bootstrapOwner, createStaff, grantApproval, login, lockSession, revokeStaffSessions } from '../src/server/auth.js';
import { saveSettings } from '../src/server/settings.js';
import { openBusinessDay, readBusinessDay } from '../src/server/business-day.js';
import { emptySettings, settingsSchema, type RestaurantSettings } from '../src/shared/settings-contracts.js';
import type { OpenBusinessDayInput } from '../src/shared/business-day-contracts.js';

const config = readConfig({ RMS_ENV: 'test' }); const credential = 'TEST-Business-Day-42!';
function fixture(path = ':memory:') {
  const db = openDatabase(path); migrate(db, 'test');
  const clock = { value: '2026-10-05T18:29:00.000Z' };
  const ctx = { requestId: randomUUID(), sourceHash: 'TEST-day-source', now: () => clock.value };
  const owner = bootstrapOwner(db, config, { loginId: 'test.day-owner', displayName: 'TEST Day Owner', credential, deviceLabel: 'TEST day' }, ctx);
  const body = (session = owner): OpenBusinessDayInput => { const view = readBusinessDay(db, config, session.sessionToken, ctx); return { tradingDate: view.serverLocalDate, openingFloatPaise: 100029, confirmed: true, expectedVersion: view.version, expectedSettingsVersion: view.settingsVersion, expectedEffectiveSettingsVersion: view.effectiveSettingsVersion }; };
  const open = (input = body(), key = randomUUID(), session = owner) => openBusinessDay(db, config, session.sessionToken, session.csrfToken, key, input, ctx);
  const save = (settings: RestaurantSettings, version = 0, effectiveAt: string | null = null) => {
    const reason = 'TEST opening policy'; const grant = grantApproval(db, config, owner, owner.staff.loginId, credential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: version + 1, reason }, ctx);
    return saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: version, effectiveAt, reason, settings, approvalToken: grant.approvalToken }, ctx);
  };
  const freshOwner = () => login(db, config, { loginId: owner.staff.loginId, credential, deviceLabel: 'TEST day return' }, ctx);
  return { db, clock, ctx, owner, body, open, save, freshOwner };
}
test('explicit date/counted cash, integer limits and conservative pending opening permissions', () => {
  const f = fixture(); try {
    const initial = readBusinessDay(f.db, config, f.owner.sessionToken, f.ctx);
    assert.equal(initial.active, null); assert.equal(initial.serverLocalDate, '2026-10-05'); assert.equal(initial.earliestTradingDate, '2026-10-04'); assert.equal(initial.suggestedFloatPaise, null); assert.equal(initial.policy.pending.length, 3);
    for (const bad of [{ tradingDate: '2026-02-30' }, { tradingDate: '2026-10-06' }, { tradingDate: '2026-10-03' }, { openingFloatPaise: null }, { openingFloatPaise: -1 }, { openingFloatPaise: 1.01 }, { openingFloatPaise: 1_000_000_001 }, { confirmed: false }, { unexpected: true }]) assert.throws(() => f.open({ ...f.body(), ...bad } as OpenBusinessDayInput));
    createStaff(f.db, f.owner, { loginId: 'test.day-counter', displayName: 'TEST Day Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, f.ctx);
    const counter = login(f.db, config, { loginId: 'test.day-counter', credential: '246810', deviceLabel: 'TEST counter' }, f.ctx);
    assert.equal(readBusinessDay(f.db, config, counter.sessionToken, f.ctx).canOpen, false); assert.throws(() => f.open(f.body(counter), randomUUID(), counter), /Only the owner/);
    const saved = f.open({ ...f.body(), tradingDate: '2026-10-04', openingFloatPaise: 0 });
    assert.equal(saved.tradingDate, '2026-10-04'); assert.equal(saved.openingFloatPaise, 0); assert.equal(saved.openedAt, '2026-10-05T18:29:00.000Z'); assert.equal(saved.openedBy, f.owner.staff.id); assert.equal(saved.origin, 'test');
    assert.throws(() => f.open(), /already open/);
  } finally { f.db.close(); }
});
test('configured alternate date windows, effective settings conflicts and operator permission', () => {
  for (const window of [0, 3, 30]) {
    const f = fixture(); try {
      const settings = emptySettings(); settings.day.openingDateWindowDays = window; settings.limits.businessDayOpener = 'operator'; settings.day.openingFloatPaise = 200000; settings.day.cutoffReminder = '04:00';
      const stale = f.body(); f.save(settings); assert.throws(() => f.open(stale), /settings changed/);
      createStaff(f.db, f.owner, { loginId: 'test.day-counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, f.ctx);
      const counter = login(f.db, config, { loginId: 'test.day-counter', credential: '246810', deviceLabel: 'TEST counter' }, f.ctx);
      const view = readBusinessDay(f.db, config, counter.sessionToken, f.ctx); assert.equal(view.canOpen, true); assert.equal(view.suggestedFloatPaise, 200000);
      const input = f.body(counter); input.tradingDate = view.earliestTradingDate; assert.equal(f.open(input, randomUUID(), counter).openingFloatPaise, 100029);
    } finally { f.db.close(); }
  }
  const f = fixture(); try {
    const settings = emptySettings(); settings.day.openingDateWindowDays = 0;
    f.save(settings, 0, '2026-10-05T18:30:00.000Z'); const before = f.body(); f.clock.value = '2026-10-05T18:30:00.000Z';
    assert.throws(() => f.open(before), /settings changed/); assert.throws(() => f.open({ ...f.body(), tradingDate: '2026-10-05' }), /date window/); assert.equal(f.open().tradingDate, '2026-10-06');
    for (const bad of [-1, 31, 1.5]) { settings.day.openingDateWindowDays = bad; assert.equal(settingsSchema.safeParse(settings).success, false); }
  } finally { f.db.close(); }
});
test('midnight and 04:00 reminder never close/reassign; later settings preserve opening policy', () => {
  const f = fixture(); try {
    const settings = emptySettings(); settings.day.cutoffReminder = '04:00'; f.save(settings); const original = f.open();
    f.clock.value = '2026-10-05T18:31:00.000Z'; let view = readBusinessDay(f.db, config, f.owner.sessionToken, f.ctx);
    assert.equal(view.serverLocalDate, '2026-10-06'); assert.deepEqual(view.active, original); assert.equal(view.reminderDue, false); assert.equal(view.reminderDueAt, '2026-10-05T22:30:00.000Z');
    settings.day.cutoffReminder = '05:00'; settings.day.openingFloatPaise = 900000; f.save(settings, 1);
    f.clock.value = '2026-10-05T22:29:59.000Z'; const fresh = f.freshOwner(); view = readBusinessDay(f.db, config, fresh.sessionToken, f.ctx); assert.equal(view.reminderDue, false);
    f.clock.value = '2026-10-05T22:30:00.000Z'; view = readBusinessDay(f.db, config, fresh.sessionToken, f.ctx); assert.equal(view.reminderDue, true); assert.deepEqual(view.active, original); assert.equal(view.policy.cutoffReminder, '05:00');
    f.clock.value = '2026-10-07T00:00:00.000Z'; const later = f.freshOwner(); assert.deepEqual(readBusinessDay(f.db, config, later.sessionToken, f.ctx).active, original);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM business_days').get()!.n, 1); assert.equal(f.db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='business-day.opened'").get()!.n, 1);
  } finally { f.db.close(); }
});
test('opening rollback is atomic; immutable facts and single active pointer enforce persistence', () => {
  const f = fixture(); try {
    const input = f.body(); const key = randomUUID();
    f.db.exec("CREATE TRIGGER test_day_failure BEFORE INSERT ON audit_events WHEN NEW.action='business-day.opened' BEGIN SELECT RAISE(ABORT,'TEST day failure'); END;");
    assert.throws(() => f.open(input, key), /TEST day failure/);
    for (const table of ['business_days', 'active_business_day', 'command_results']) assert.equal(f.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n, 0);
    f.db.exec('DROP TRIGGER test_day_failure'); const saved = f.open(input, key);
    assert.deepEqual(f.open(input, key), saved); assert.throws(() => f.open({ ...input, openingFloatPaise: 100030 }, key), /different data/);
    assert.throws(() => f.db.prepare('UPDATE business_days SET opening_float_paise=0 WHERE id=?').run(saved.id), /immutable/);
    assert.throws(() => f.db.prepare('DELETE FROM business_days WHERE id=?').run(saved.id), /append-only/);
    assert.throws(() => f.db.exec('DELETE FROM active_business_day'), /not implemented/);
    assert.throws(() => f.db.prepare('INSERT INTO active_business_day VALUES (?,?)').run('main', saved.id), /UNIQUE/);
    const lastActivity = f.db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(f.owner.sessionId)!.last_seen_at;
    f.clock.value = '2026-10-05T18:30:00.000Z'; readBusinessDay(f.db, config, f.owner.sessionToken, f.ctx);
    assert.equal(f.db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(f.owner.sessionId)!.last_seen_at, lastActivity);
    lockSession(f.db, f.owner.sessionToken, f.ctx); assert.throws(() => f.open(input, key), /Unlock/);
  } finally { f.db.close(); }
});
test('durable replay survives reopen, enforces revocation and blocks production activation', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-day-reopen-')); const path = join(directory, 'day.sqlite'); const f = fixture(path);
  const input = f.body(); const key = randomUUID(); const saved = f.open(input, key); f.db.close();
  const db = openDatabase(path); try {
    migrate(db, 'test'); assert.deepEqual(readBusinessDay(db, config, f.owner.sessionToken, f.ctx).active, saved);
    assert.deepEqual(openBusinessDay(db, config, f.owner.sessionToken, f.owner.csrfToken, key, input, f.ctx), saved);
    const production = { ...config, environment: 'production' as const };
    assert.equal(readBusinessDay(db, production, f.owner.sessionToken, f.ctx).canOpen, false);
    assert.throws(() => openBusinessDay(db, production, f.owner.sessionToken, f.owner.csrfToken, key, input, f.ctx), /go-live approval/);
    const recoverySession = login(db, config, { loginId: f.owner.staff.loginId, credential, deviceLabel: 'TEST revoke other device' }, f.ctx);
    revokeStaffSessions(db, recoverySession, f.owner.staff.id, 'TEST revoke day opener', f.ctx);
    assert.throws(() => openBusinessDay(db, config, f.owner.sessionToken, f.owner.csrfToken, key, input, f.ctx), /Sign in/);
  } finally { db.close(); rmSync(directory, { recursive: true }); }
});
test('migration 6 to 7 retains legacy settings JSON/catalogue/audit and applies safe missing policy defaults', () => {
  const db = openDatabase(':memory:'); try {
    migrate(db, 'test', migrations.filter(m => m.version <= 6));
    const ctx = { requestId: randomUUID(), sourceHash: 'TEST-migration', now: () => '2026-10-05T10:00:00.000Z' };
    const owner = bootstrapOwner(db, config, { loginId: 'test.migration-day', displayName: 'TEST Migration Day', credential, deviceLabel: 'TEST migration' }, ctx);
    const legacy = emptySettings() as unknown as { day: Record<string, unknown>; limits: Record<string, unknown> };
    delete legacy.day.openingDateWindowDays; delete legacy.limits.businessDayOpener; const json = JSON.stringify(legacy);
    const key = randomUUID(); const reason = 'TEST legacy settings'; const grant = grantApproval(db, config, owner, owner.staff.loginId, credential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason }, ctx);
    const input = { expectedVersion: 0, effectiveAt: null, reason, settings: legacy, approvalToken: grant.approvalToken };
    const saved = saveSettings(db, config, owner.sessionToken, owner.csrfToken, key, input, ctx);
    assert.equal(JSON.stringify(saved.settings), json);
    db.prepare('INSERT INTO catalogue_revisions VALUES (?,?,?,?,?,?,?,?)').run('test-old-menu', 1, ctx.now(), owner.staff.id, 'test.legacy', 'TEST retain', '{}', 1);
    const count = db.prepare('SELECT COUNT(*) n FROM audit_events').get()!.n;
    migrate(db, 'test'); assert.equal(db.prepare('SELECT payload_json FROM settings_revisions').get()!.payload_json, json); assert.equal(db.prepare('SELECT payload_json FROM catalogue_revisions').get()!.payload_json, '{}'); assert.equal(db.prepare('SELECT COUNT(*) n FROM audit_events').get()!.n, count);
    assert.deepEqual(saveSettings(db, config, owner.sessionToken, owner.csrfToken, key, { ...input, approvalToken: 'expired-legacy-grant' }, ctx), saved);
    const parsed = settingsSchema.parse(legacy); assert.equal(parsed.day.openingDateWindowDays, undefined); assert.equal(parsed.limits.businessDayOpener, undefined);
    const view = readBusinessDay(db, config, owner.sessionToken, ctx); assert.equal(view.policy.opener, 'owner'); assert.equal(view.policy.openingDateWindowDays, 1); assert.equal(view.policy.pending.length, 3);
    assert.equal(openBusinessDay(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { tradingDate: view.serverLocalDate, openingFloatPaise: 29, confirmed: true, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1 }, ctx).openingFloatPaise, 29);
  } finally { db.close(); }
});
