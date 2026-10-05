import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { readConfig } from '../src/server/config.js';
import { bootstrapOwner, createStaff, grantApproval, login, revokeStaffSessions } from '../src/server/auth.js';
import { readSettings, readSettingsRevision, saveSettings, settingsHistory } from '../src/server/settings.js';
import { emptySettings, parseHundredths, settingsSchema, type RestaurantSettings } from '../src/shared/settings-contracts.js';
import type { AppError } from '../src/server/errors.js';

const config = readConfig({ RMS_ENV: 'test' });
const credential = 'TEST-Settings-Owner-42!';
function fixture(path = ':memory:') {
  const db = openDatabase(path); migrate(db, 'test');
  const clock = { value: '2026-10-02T10:00:00.000Z' };
  const context = { requestId: randomUUID(), sourceHash: 'TEST-source', now: () => clock.value };
  const owner = bootstrapOwner(db, config, { loginId: 'test.settings-owner', displayName: 'TEST Settings Owner', credential, deviceLabel: 'TEST settings' }, context);
  function save(settings: RestaurantSettings, expectedVersion: number, effectiveAt: string | null = null, requestKey = randomUUID()) {
    const reason = 'TEST configuration revision';
    const grant = grantApproval(db, config, owner, owner.staff.loginId, credential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: expectedVersion + 1, reason }, context);
    const input = { expectedVersion, effectiveAt, reason, settings, approvalToken: grant.approvalToken };
    return { input, key: requestKey, result: () => saveSettings(db, config, owner.sessionToken, owner.csrfToken, requestKey, input, context), grant };
  }
  return { db, clock, context, owner, save };
}

test('settings are initially unconfigured; exact entry, alternate profiles and contradiction validation', () => {
  const { db, context, owner } = fixture();
  try {
    const initial = readSettings(db, config, owner.sessionToken, context);
    assert.equal(initial.state, 'unconfigured'); assert.equal(initial.version, 0); assert.equal(initial.current, null);
    assert.equal(initial.liveInvoicingEnabled, false); assert.ok(initial.pending.includes('Accountant-approved billing'));
    assert.equal(parseHundredths('0.29'), 29); assert.equal(parseHundredths(''), null); assert.equal(parseHundredths('123456.78'), 12345678);
    for (const value of ['1.001', '-1', 'Infinity', '1e3', '9007199254740991000']) assert.throws(() => parseHundredths(value));
    const pending = emptySettings(); assert.ok(settingsSchema.safeParse(pending).success);
    const testProfile = emptySettings();
    testProfile.financial = { ...testProfile.financial, status: 'test', registration: 'registered', registrationNumber: 'TEST-REGISTRATION', priceBasis: 'inclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-only', label: 'TEST synthetic tax', components: [{ label: 'TEST component', rateBps: 725 }] }] };
    assert.ok(settingsSchema.safeParse(testProfile).success);
    const unregistered = structuredClone(testProfile); unregistered.financial.registration = 'unregistered'; unregistered.financial.registrationNumber = null;
    assert.equal(settingsSchema.safeParse(unregistered).success, false);
    unregistered.financial.profiles = []; unregistered.financial.priceBasis = 'exclusive'; assert.ok(settingsSchema.safeParse(unregistered).success);
    const approved = structuredClone(unregistered); approved.origin = 'configured'; approved.financial.status = 'approved';
    assert.equal(settingsSchema.safeParse(approved).success, false);
    approved.financial.accountant = 'TEST accountant'; approved.financial.approvalReference = 'TEST evidence'; approved.financial.approvedOn = '2026-10-02';
    assert.ok(settingsSchema.safeParse(approved).success);
    approved.origin = 'test'; assert.equal(settingsSchema.safeParse(approved).success, false);
    const invalids = [
      { ...pending, identity: { ...pending.identity, name: 'Unsupported\ntext' } },
      { ...pending, tables: [{ id: 'a', label: 'A', capacity: 4, zone: null, active: true }, { id: 'a', label: 'A', capacity: 0, zone: null, active: true }] },
      { ...pending, hours: [{ day: 1, closed: false, open: '12:00', close: '12:00' }, { day: 1, closed: false, open: '25:00', close: '13:00' }] },
      { ...pending, limits: { ...pending.limits, operatorDiscountPaise: 1.5, operatorDiscountBps: 10001 } },
      { ...pending, unknown: 'rejected' },
    ];
    for (const invalid of invalids) assert.equal(settingsSchema.safeParse(invalid).success, false);
  } finally { db.close(); }
});

test('settings writes require live owner session, CSRF and a fresh exact approval', () => {
  const { db, owner, context, save } = fixture();
  try {
    const staff = createStaff(db, owner, { loginId: 'test.settings-counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, context);
    const operator = login(db, config, { loginId: staff.loginId, credential: '246810', deviceLabel: 'TEST counter' }, context);
    const attempt = save(emptySettings(), 0);
    assert.throws(() => readSettings(db, config, operator.sessionToken, context), /Only the owner/);
    assert.throws(() => settingsHistory(db, config, operator.sessionToken, undefined, context), /Only the owner/);
    assert.throws(() => saveSettings(db, config, operator.sessionToken, operator.csrfToken, randomUUID(), attempt.input, context), /Only the owner/);
    assert.throws(() => saveSettings(db, config, owner.sessionToken, 'wrong', attempt.key, attempt.input, context), /Refresh/);
    assert.throws(() => saveSettings(db, config, owner.sessionToken, owner.csrfToken, attempt.key, { ...attempt.input, reason: 'TEST different reason' }, context), /fresh approval/);
    assert.throws(() => saveSettings(db, config, owner.sessionToken, owner.csrfToken, attempt.key, { ...attempt.input, approvalToken: 'wrong' }, context), /fresh approval/);
    assert.equal(readSettings(db, config, owner.sessionToken, context).version, 0);
    const saved = attempt.result(); assert.equal(saved.version, 1);
    const audit = db.prepare("SELECT actor_id,approver_id,details_json FROM audit_events WHERE action='settings.updated'").get()!;
    assert.equal(audit.actor_id, owner.staff.id); assert.equal(audit.approver_id, owner.staff.id);
    const persisted = JSON.stringify(db.prepare('SELECT * FROM settings_revisions').all()) + JSON.stringify(db.prepare('SELECT * FROM command_results').all()) + JSON.stringify(audit);
    assert.equal(persisted.includes(credential), false); assert.equal(persisted.includes(attempt.grant.approvalToken), false);
  } finally { db.close(); }
});

test('effective dates select current settings and preserve immutable historical snapshots', () => {
  const { db, context, owner, clock, save } = fixture();
  try {
    const first = emptySettings(); first.identity.name = 'TEST Original'; first.tables = [{ id: 'table-one', label: 'TEST One', capacity: 4, zone: null, active: true }];
    first.financial = { ...first.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-even' };
    const v1 = save(first, 0).result();
    const next = structuredClone(first); next.identity.name = 'TEST Changed'; next.tables[0].label = 'TEST Renamed'; next.tables[0].capacity = 6;
    next.financial = { ...next.financial, registration: 'registered', registrationNumber: 'TEST-REG', priceBasis: 'inclusive', profiles: [{ id: 'test-profile', label: 'TEST synthetic profile', components: [{ label: 'TEST component', rateBps: 825 }] }] };
    const v2 = save(next, 1, '2026-10-02T10:05:00.000Z').result();
    let state = readSettings(db, config, owner.sessionToken, context); assert.equal(state.version, 2); assert.equal(state.current?.id, v1.id); assert.equal(state.latest?.id, v2.id);
    assert.deepEqual(readSettingsRevision(db, config, owner.sessionToken, v1.id, context).settings, first);
    assert.throws(() => save(next, 2).result(), /later revision/);
    assert.throws(() => save(next, 2, '2026-10-01T10:00:00.000Z').result(), /future effective/);
    clock.value = '2026-10-02T10:05:00.000Z'; state = readSettings(db, config, owner.sessionToken, context);
    assert.equal(state.current?.settings.identity.name, 'TEST Changed'); assert.equal(state.current?.settings.tables[0].capacity, 6);
    assert.equal(state.current?.settings.financial.profiles[0].components[0].rateBps, 825);
    assert.equal(readSettingsRevision(db, config, owner.sessionToken, v1.id, context).settings.financial.registration, 'unregistered');
    assert.throws(() => save(first, 1).result(), /Settings changed/);
    assert.throws(() => db.exec("UPDATE settings_revisions SET reason='edited'"), /immutable/);
    assert.throws(() => db.exec('DELETE FROM settings_revisions'), /append-only/);
    assert.deepEqual(settingsHistory(db, config, owner.sessionToken, undefined, context).revisions.map(row => row.version), [2,1]);
    assert.deepEqual(settingsHistory(db, config, owner.sessionToken, 2, context).revisions.map(row => row.version), [1]);
    assert.throws(() => readSettingsRevision(db, config, owner.sessionToken, 'missing', context), /not found/);
  } finally { db.close(); }
});

test('durable replay survives reopening, rejects changed intent and rechecks revoked access', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-settings-')); const path = join(directory, 'settings.sqlite');
  const fixtureState = fixture(path); const { db, owner, context, save } = fixtureState;
  const attempt = save(emptySettings(), 0); const saved = attempt.result();
  assert.deepEqual(attempt.result(), saved);
  assert.throws(() => saveSettings(db, config, owner.sessionToken, owner.csrfToken, attempt.key, { ...attempt.input, settings: { ...attempt.input.settings, identity: { ...attempt.input.settings.identity, name: 'TEST changed retry' } } }, context), /different data/);
  db.close();
  const reopened = openDatabase(path);
  try {
    migrate(reopened, 'test');
    assert.deepEqual(saveSettings(reopened, config, owner.sessionToken, owner.csrfToken, attempt.key, { ...attempt.input, approvalToken: 'expired-or-lost-token' }, context), saved);
    revokeStaffSessions(reopened, owner, owner.staff.id, 'TEST revocation', context);
    // revokeStaffSessions preserves its own session, so explicitly revoke it to simulate logout/device loss.
    reopened.prepare('UPDATE auth_sessions SET revoked_at=? WHERE id=?').run(context.now(), owner.sessionId);
    assert.throws(() => saveSettings(reopened, config, owner.sessionToken, owner.csrfToken, attempt.key, attempt.input, context), /Sign in/);
    assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM settings_revisions').get()?.n, 1);
  } finally { reopened.close(); rmSync(directory, { recursive: true }); }
});

test('failed settings transaction rolls back revision, audit, approval consumption and replay result', () => {
  const { db, save } = fixture();
  try {
    const attempt = save(emptySettings(), 0);
    db.exec("CREATE TRIGGER test_settings_audit_failure BEFORE INSERT ON audit_events WHEN NEW.action='settings.updated' BEGIN SELECT RAISE(ABORT,'TEST failure'); END;");
    assert.throws(() => attempt.result(), /TEST failure/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM settings_revisions').get()?.n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM command_results').get()?.n, 0);
    assert.equal(db.prepare('SELECT consumed_at FROM approval_grants WHERE id=?').get(attempt.grant.approvalId)?.consumed_at, null);
    db.exec('DROP TRIGGER test_settings_audit_failure'); assert.equal(attempt.result().version, 1);
  } finally { db.close(); }
});

test('expired approval, malformed dates, invalid fields and production test configuration are rejected', () => {
  const { db, save, owner, context, clock } = fixture();
  try {
    const attempt = save(emptySettings(), 0); clock.value = '2026-10-02T10:02:01.000Z';
    assert.throws(() => attempt.result(), /fresh approval/);
    const invalid = save(emptySettings(), 0, '2026-02-30T10:00:00.000Z'); assert.throws(() => invalid.result());
    const malformed = save(emptySettings(), 0); malformed.input.settings.identity.email = 'not-an-email';
    assert.throws(() => malformed.result(), (error: unknown) => (error as AppError).fieldErrors?.['settings.identity.email'] !== undefined);
    const production = readConfig({ RMS_ENV: 'production', RMS_DATABASE_PATH: join(tmpdir(), 'TEST-production-settings.sqlite') });
    assert.throws(() => saveSettings(db, production, owner.sessionToken, owner.csrfToken, randomUUID(), save(emptySettings(), 0).input, context), /Test settings cannot/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM settings_revisions').get()?.n, 0);
  } finally { db.close(); }
});

test('migration 5 preserves version-4 data and introduces no seeded restaurant or financial settings', () => {
  const db = openDatabase(':memory:');
  try {
    migrate(db, 'test', migrations.slice(0, 4));
    db.prepare('INSERT INTO restaurant_tables VALUES (?,?,?,?)').run('existing-table', 'TEST Existing', 8, 1);
    db.prepare('INSERT INTO audit_events(id,action,entity_id,request_id,details_json) VALUES (?,?,?,?,?)').run('existing-audit', 'test.event', 'TEST', 'TEST', '{}');
    migrate(db, 'test'); migrate(db, 'test');
    assert.equal(db.prepare('SELECT label FROM restaurant_tables WHERE id=?').get('existing-table')?.label, 'TEST Existing');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM audit_events').get()?.n, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM settings_revisions').get()?.n, 0);
    assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
  } finally { db.close(); }
});
