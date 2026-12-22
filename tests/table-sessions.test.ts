import { test } from 'node:test';
import { beforeDayClose } from './helpers/old-schema.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openDatabase, migrate, transaction } from '../src/server/db/database.js';
import { migrations } from '../src/server/db/migrations.js';
import { readConfig } from '../src/server/config.js';
import { bootstrapOwner, grantApproval, lockSession, createStaff, login } from '../src/server/auth.js';
import { emptySettings, type RestaurantSettings } from '../src/shared/settings-contracts.js';
import { saveSettings } from '../src/server/settings.js';
import { openBusinessDay, readBusinessDay } from '../src/server/business-day.js';
import { readTableGrid } from '../src/server/tables.js';
import { mutateSession, previewSession, sessionRecord, readSessionDetail, sessionWork, tableGridVersion, linkSessionOrderInTransaction, recordSessionWorkInTransaction } from '../src/server/table-sessions.js';
import type { SessionWork } from '../src/shared/session-contracts.js';
import type { CommandContext } from '../src/server/db/commands.js';

const config = readConfig({ RMS_ENV: 'test' }); const credential = 'TEST-Session-Owner-42!';
function fixture(path = ':memory:', open = true, schema = 8) {
  const db = openDatabase(path); migrate(db, 'test', migrations.filter(m => m.version <= schema)); const ctx = { requestId: randomUUID(), sourceHash: 'TEST-session', now: () => '2026-10-09T10:00:00.000Z' };
  const owner = bootstrapOwner(db, config, { loginId: 'test.session-owner', displayName: 'TEST Session Owner', credential, deviceLabel: 'TEST sessions' }, ctx);
  const settings = emptySettings(); settings.tables = ['a', 'b', 'c', 'd'].map(id => ({ id, label: `TEST ${id.toUpperCase()}`, capacity: 4, zone: null, active: true }));
  function save(value: RestaurantSettings, version: number) { const reason = 'TEST session settings'; const grant = grantApproval(db, config, owner, owner.staff.loginId, credential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: version + 1, reason }, ctx); return saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: version, effectiveAt: null, reason, settings: value, approvalToken: grant.approvalToken }, ctx); }
  save(settings, 0); if (open) beforeDayClose(db, () => { const day = readBusinessDay(db, config, owner.sessionToken, ctx); openBusinessDay(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { tradingDate: day.serverLocalDate, openingFloatPaise: 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, ctx); });
  const base = () => { const grid = readTableGrid(db, config, owner.sessionToken, ctx); return { expectedGridVersion: grid.gridVersion!, expectedSettingsVersion: grid.settingsVersion, expectedEffectiveSettingsVersion: grid.effectiveSettingsVersion }; };
  const seatInput = (ids = ['a'], guests = 2) => ({ ...base(), dayId: readTableGrid(db, config, owner.sessionToken, ctx).dayId!, tableIds: ids, guests, assignedStaffId: null, confirmed: true });
  const write = (op: string, payload: unknown, approvalToken: string | null = null, key = randomUUID()) => mutateSession(db, config, owner.sessionToken, owner.csrfToken, key, op, { payload, approvalToken }, ctx);
  const sessionInput = (id: string) => ({ ...base(), sessionId: id, expectedSessionVersion: sessionRecord(db, id).version });
  function review(action: 'move' | 'merge' | 'release', id: string, extra = {}) { const payload = { ...sessionInput(id), ...extra }; return { payload, preview: previewSession(db, config, owner.sessionToken, owner.csrfToken, { ...payload, action }, ctx) }; }
  const command: CommandContext = { actorId: owner.staff.id, requestKey: randomUUID(), requestId: ctx.requestId, now: ctx.now, authorize: () => {} };
  function work(id: string, orderId: string, update: Partial<SessionWork> = {}) { transaction(db, () => { linkSessionOrderInTransaction(db, id, orderId, sessionRecord(db, id).version, command); recordSessionWorkInTransaction(db, config, { orderId, reference: `TEST ${orderId}`, unresolvedKitchen: 0, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [], evidence: 'simulation', ...update }, 0, command); }); }
  return { db, ctx, owner, settings, save, base, seatInput, sessionInput, review, write, work, command };
}
test('seating requires current day, capacity, staff, free tables and durable optimistic identity', () => {
  const f = fixture(); try {
    for (const input of [{ ...f.seatInput(), guests: 0 }, { ...f.seatInput(), guests: 5 }, { ...f.seatInput(), tableIds: ['a', 'a'] }, { ...f.seatInput(), tableIds: ['unknown'] }, { ...f.seatInput(), assignedStaffId: randomUUID() }]) assert.throws(() => f.write('seat', input));
    const body = f.seatInput(['a', 'b'], 6); const key = randomUUID(); const saved = f.write('seat', body, null, key); assert.deepEqual(f.write('seat', body, null, key), saved); assert.throws(() => f.write('seat', { ...body, guests: 5 }, null, key), /different data/);
    assert.throws(() => f.write('seat', body), /Tables or settings changed/); assert.throws(() => f.write('seat', f.seatInput(['a'])), /occupies/);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 2); assert.equal(sessionRecord(f.db, saved.sessionId).guests, 6); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables[0].state, 'occupied');
    const changed = structuredClone(f.settings); changed.tables[0].active = false; assert.throws(() => f.save(changed, 1), /occupied table/);
    changed.tables[0].active = true; changed.tables[0].label = 'TEST Renamed'; f.save(changed, 1); const detail = readSessionDetail(f.db, config, f.owner.sessionToken, saved.sessionId, undefined, f.ctx); assert.equal(detail.session.tables[0].label, 'TEST A'); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables[0].label, 'TEST Renamed');
    lockSession(f.db, f.owner.sessionToken, f.ctx); assert.throws(() => f.write('seat', body, null, key), /Unlock/);
  } finally { f.db.close(); }
  const noDay = fixture(':memory:', false); try { assert.throws(() => noDay.write('seat', { ...noDay.seatInput(), dayId: randomUUID() }), /active business day/); } finally { noDay.db.close(); }
});
test('transfer and grouping retain history and optimistic previews; merge preserves order/invoice identity', () => {
  const f = fixture(); try {
    const first = f.write('seat', f.seatInput()); const second = f.write('seat', f.seatInput(['b']));
    let review = f.review('move', first.sessionId, { tableIds: ['c', 'd'] }); const stale = review;
    f.write('bill-request', { ...f.sessionInput(first.sessionId), confirmed: true }); assert.throws(() => f.write('move', { ...stale.payload, reason: 'TEST move', previewToken: stale.preview.token, confirmed: true }), /changed/);
    review = f.review('move', first.sessionId, { tableIds: ['c', 'd'] }); f.write('move', { ...review.payload, reason: 'TEST group transfer', previewToken: review.preview.token, confirmed: true }); assert.equal(f.db.prepare('SELECT session_id FROM table_assignments WHERE table_id=?').get('a'), undefined); assert.equal(sessionRecord(f.db, first.sessionId).tables.length, 2);
    f.work(first.sessionId, 'order-a', { unresolvedKitchen: 2, invoices: [{ id: 'invoice-a', number: 'TEST/0001', balancePaise: 29 }] }); f.work(second.sessionId, 'order-b', { invoices: [{ id: 'invoice-b', number: 'TEST/0002', balancePaise: 0 }] });
    const merge = f.review('merge', first.sessionId, { targetSessionId: second.sessionId, expectedTargetVersion: sessionRecord(f.db, second.sessionId).version }); assert.deepEqual(merge.preview.work.invoices.map(i => i.number), ['TEST/0001', 'TEST/0002']);
    const result = f.write('merge', { ...merge.payload, reason: 'TEST merge confirmed', previewToken: merge.preview.token, confirmed: true }); assert.equal(result.sessionId, second.sessionId); assert.equal(sessionRecord(f.db, first.sessionId).status, 'merged'); assert.equal(sessionRecord(f.db, second.sessionId).guests, 4);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 3); assert.equal(f.db.prepare('SELECT session_id FROM session_order_refs WHERE order_id=?').get('order-a')!.session_id, first.sessionId);
    assert.deepEqual(sessionWork(f.db, [second.sessionId]).invoices.map(i => i.number), ['TEST/0001', 'TEST/0002']); assert.equal(readSessionDetail(f.db, config, f.owner.sessionToken, first.sessionId, undefined, f.ctx).revisions.at(-1)!.snapshot.tables[0].label, 'TEST A');
    assert.throws(() => transaction(f.db, () => recordSessionWorkInTransaction(f.db, config, { orderId: 'order-a', reference: 'TEST order-a', unresolvedKitchen: 0, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [{ id: 'invoice-a', number: 'RENAMED', balancePaise: 0 }], evidence: 'simulation' }, 1, f.command)), /invoice identities/);
  } finally { f.db.close(); }
});
test('failed/racing merge rolls back both participants, assignments, events and audit', () => {
  const f = fixture(); try {
    const a = f.write('seat', f.seatInput()); const b = f.write('seat', f.seatInput(['b'])); const proposal = f.review('merge', a.sessionId, { targetSessionId: b.sessionId, expectedTargetVersion: 1 }); const key = randomUUID(); const body = { ...proposal.payload, reason: 'TEST atomic merge', previewToken: proposal.preview.token, confirmed: true };
    f.db.exec("CREATE TRIGGER test_merge_failure BEFORE INSERT ON audit_events WHEN NEW.action='table-session.merge' BEGIN SELECT RAISE(ABORT,'TEST merge failure'); END;"); assert.throws(() => f.write('merge', body, null, key), /TEST merge failure/);
    assert.equal(sessionRecord(f.db, a.sessionId).status, 'open'); assert.equal(sessionRecord(f.db, b.sessionId).version, 1); assert.equal(tableGridVersion(f.db), 2); assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_session_merges').get()!.n, 0);
    f.db.exec('DROP TRIGGER test_merge_failure'); const merged = f.write('merge', body, null, key); assert.deepEqual(f.write('merge', body, null, key), merged); assert.throws(() => f.write('merge', body), /changed/);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 2); assert.equal(new Set(f.db.prepare('SELECT session_id FROM table_assignments').all().map(row => row.session_id)).size, 1);
  } finally { f.db.close(); }
});
test('release needs departure/clearance and known resolved work; prepayment never releases occupancy', () => {
  const f = fixture(); try {
    const seated = f.write('seat', f.seatInput()); f.work(seated.sessionId, 'prepaid', { unresolvedKitchen: 1, invoices: [{ id: 'paid-invoice', number: 'TEST/PAID', balancePaise: 0 }] }); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables[0].state, 'occupied');
    let review = f.review('release', seated.sessionId); assert.ok(review.preview.blockers.length); assert.throws(() => f.write('release', { ...review.payload, reason: 'TEST departure', departed: true, cleared: true, exception: false, confirmed: true, previewToken: review.preview.token }), /outstanding work/);
    transaction(f.db, () => recordSessionWorkInTransaction(f.db, config, { orderId: 'prepaid', reference: 'TEST prepaid', unresolvedKitchen: 0, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [{ id: 'paid-invoice', number: 'TEST/PAID', balancePaise: 0 }], evidence: 'simulation' }, 1, f.command)); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables[0].state, 'awaiting-clearance');
    review = f.review('release', seated.sessionId); const input = { ...review.payload, reason: 'TEST guests departed', departed: true, cleared: true, exception: false, confirmed: true, previewToken: review.preview.token }; assert.throws(() => f.write('release', { ...input, cleared: false }), /required table clearance/); assert.throws(() => f.write('release', { ...input, departed: false }));
    const result = f.write('release', input); assert.equal(result.status, 'closed'); assert.equal(f.db.prepare('SELECT COUNT(*) n FROM table_assignments').get()!.n, 0); assert.equal(sessionWork(f.db, [seated.sessionId]).invoices[0].number, 'TEST/PAID');
    const next = f.write('seat', f.seatInput()); assert.notEqual(next.sessionId, seated.sessionId); assert.equal(sessionRecord(f.db, seated.sessionId).status, 'closed');
  } finally { f.db.close(); }
});
test('unknown dependencies cannot be overridden; known unresolved exception needs exact current owner approval', () => {
  const f = fixture(); try {
    const settings = structuredClone(f.settings); settings.limits.tableReleaseException = 'owner'; f.save(settings, 1); const seated = f.write('seat', f.seatInput());
    transaction(f.db, () => linkSessionOrderInTransaction(f.db, seated.sessionId, 'unknown-order', 1, f.command)); let review = f.review('release', seated.sessionId); assert.equal(review.preview.exceptionAllowed, false);
    assert.throws(() => f.write('release', { ...review.payload, reason: 'TEST unknown override', previewToken: review.preview.token, departed: true, cleared: true, confirmed: true, exception: true }, 'fake-token'), /cannot be bypassed/);
    transaction(f.db, () => recordSessionWorkInTransaction(f.db, config, { orderId: 'unknown-order', reference: 'TEST now verified', unresolvedKitchen: 1, unbilledQuantity: 1, pendingPayments: 1, refundPaise: 0, invoices: [{ id: 'due', number: 'TEST/DUE', balancePaise: 29 }], evidence: 'simulation' }, 0, f.command));
    review = f.review('release', seated.sessionId); const reason = 'TEST owner documented exception'; const grant = grantApproval(f.db, config, f.owner, f.owner.staff.loginId, credential, { action: 'table-session.release-exception', entityId: seated.sessionId, entityVersion: review.preview.source.version + 1, reason, amountPaise: 29 }, f.ctx); const body = { ...review.payload, reason, previewToken: review.preview.token, departed: true, cleared: true, confirmed: true, exception: true }; const key = randomUUID();
    f.db.exec("CREATE TRIGGER test_release_failure BEFORE INSERT ON audit_events WHEN NEW.action='table-session.release' BEGIN SELECT RAISE(ABORT,'TEST release failure'); END;"); assert.throws(() => f.write('release', body, grant.approvalToken, key), /TEST release failure/); assert.equal(f.db.prepare('SELECT consumed_at FROM approval_grants WHERE id=?').get(grant.approvalId)!.consumed_at, null); assert.equal(sessionRecord(f.db, seated.sessionId).status, 'open');
    f.db.exec('DROP TRIGGER test_release_failure'); const saved = f.write('release', body, grant.approvalToken, key); assert.equal(saved.status, 'closed'); assert.deepEqual(f.write('release', body, 'expired-or-lost', key), saved); assert.equal(sessionWork(f.db, [seated.sessionId]).balancePaise, 29);
    const persisted = JSON.stringify(f.db.prepare('SELECT * FROM table_session_events').all()) + JSON.stringify(f.db.prepare('SELECT * FROM command_results').all()) + JSON.stringify(f.db.prepare('SELECT * FROM audit_events').all()); assert.equal(persisted.includes(grant.approvalToken), false);
  } finally { f.db.close(); }
});
test('sessions/identities survive restart and migration 7 to 8 preserves existing opening/settings', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rms-session-reopen-')); const path = join(directory, 'sessions.sqlite'); const f = fixture(path); const body = f.seatInput(); const key = randomUUID(); const saved = f.write('seat', body, null, key); f.db.close();
  const db = openDatabase(path); try { migrate(db, 'test'); assert.deepEqual(mutateSession(db, config, f.owner.sessionToken, f.owner.csrfToken, key, 'seat', { payload: body, approvalToken: null }, f.ctx), saved); assert.equal(sessionRecord(db, saved.sessionId).tables[0].label, 'TEST A'); assert.throws(() => db.exec('DELETE FROM table_sessions'), /retained/); assert.throws(() => db.exec("UPDATE table_session_revisions SET reason='changed'"), /immutable/); } finally { db.close(); rmSync(directory, { recursive: true }); }
  const previous = fixture(':memory:', true, 7); const legacy = previous.db; try {
    legacy.prepare('INSERT INTO restaurant_tables VALUES (?,?,?,?)').run('legacy', 'TEST retained', 4, 1);
    const preserved = () => ['settings_revisions', 'business_days', 'active_business_day', 'staff', 'audit_events', 'command_results'].map(table => legacy.prepare(`SELECT * FROM ${table}`).all()); const before = preserved();
    const count = legacy.prepare('SELECT COUNT(*) n FROM schema_migrations').get()!.n; migrate(legacy, 'test', migrations.filter(m => m.version <= 8)); assert.deepEqual(preserved(), before); assert.equal(legacy.prepare('SELECT COUNT(*) n FROM schema_migrations').get()!.n, Number(count) + 1); assert.equal(legacy.prepare('SELECT label FROM restaurant_tables').get()!.label, 'TEST retained'); assert.equal(tableGridVersion(legacy), 0);
  } finally { legacy.close(); }
});

test('effective writer/clearance policies stay adjustable, pending conservative, and production blocked', () => {
  const f = fixture(); try {
    createStaff(f.db, f.owner, { loginId: 'test.session-counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, f.ctx);
    const counter = login(f.db, config, { loginId: 'test.session-counter', credential: '246810', deviceLabel: 'TEST alternate device' }, f.ctx);
    const write = (payload: unknown, key = randomUUID()) => mutateSession(f.db, config, counter.sessionToken, counter.csrfToken, key, 'seat', { payload, approvalToken: null }, f.ctx);
    assert.throws(() => write(f.seatInput()), /Only the owner/);
    const configured = structuredClone(f.settings); configured.limits.tableSessionWriter = 'operator'; configured.day.clearance = 'departure-confirmed'; f.save(configured, 1);
    const key = randomUUID(), body = f.seatInput(); const a = write(body, key); assert.equal(sessionRecord(f.db, a.sessionId).staffId, counter.staff.id); assert.equal(sessionRecord(f.db, a.sessionId).clearance, 'departure-confirmed');
    configured.limits.tableSessionWriter = 'owner'; configured.day.clearance = 'staff-confirmed'; f.save(configured, 2); assert.throws(() => write(body, key), /Only the owner/);
    const b = f.write('seat', f.seatInput(['b'])); const merge = f.review('merge', a.sessionId, { targetSessionId: b.sessionId, expectedTargetVersion: 1 }); f.write('merge', { ...merge.payload, reason: 'TEST strictest clearance', previewToken: merge.preview.token, confirmed: true }); assert.equal(sessionRecord(f.db, b.sessionId).clearance, 'staff-confirmed');
    const c = f.write('seat', f.seatInput(['c'])); configured.day.clearance = 'departure-confirmed'; f.save(configured, 3); const d = f.write('seat', f.seatInput(['d'])); f.work(d.sessionId, 'TEST-departure-d', { invoices: [{ id: 'test-d-paid', number: 'TEST/DPAID', balancePaise: 0 }] }); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables.find(t => t.id === 'd')!.state, 'occupied'); assert.equal(sessionRecord(f.db, c.sessionId).clearance, 'staff-confirmed'); const release = f.review('release', d.sessionId); f.write('release', { ...release.payload, reason: 'TEST departure policy', previewToken: release.preview.token, confirmed: true, departed: true, cleared: false, exception: false });
    assert.throws(() => mutateSession(f.db, { ...config, environment: 'production' }, f.owner.sessionToken, f.owner.csrfToken, randomUUID(), 'seat', { payload: f.seatInput(['d']), approvalToken: null }, f.ctx), /production activation/);
  } finally { f.db.close(); }
});

test('chained merges keep original links, deduplicate invoices and invalidate previews after work changes', () => {
  const f = fixture(); try {
    const a = f.write('seat', f.seatInput()), b = f.write('seat', f.seatInput(['b'])), c = f.write('seat', f.seatInput(['c'])); const shared = { id: 'shared-invoice', number: 'TEST/SHARED', balancePaise: 29 };
    f.work(a.sessionId, 'chain-a', { invoices: [shared] }); f.work(b.sessionId, 'chain-b', { invoices: [shared] });
    for (const [source, target] of [[a.sessionId, b.sessionId], [b.sessionId, c.sessionId]]) { const merge = f.review('merge', source, { targetSessionId: target, expectedTargetVersion: sessionRecord(f.db, target).version }); f.write('merge', { ...merge.payload, reason: 'TEST chained merge', previewToken: merge.preview.token, confirmed: true }); }
    assert.equal(sessionWork(f.db, [c.sessionId]).orders.length, 2); assert.equal(sessionWork(f.db, [c.sessionId]).balancePaise, 29); assert.equal(sessionWork(f.db, [c.sessionId]).invoices.length, 1);
    const before = f.review('release', c.sessionId); const version = sessionRecord(f.db, c.sessionId).version;
    transaction(f.db, () => recordSessionWorkInTransaction(f.db, config, { orderId: 'chain-a', reference: 'TEST linked source after merge', unresolvedKitchen: 1, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [shared], evidence: 'simulation' }, 1, f.command));
    assert.equal(sessionRecord(f.db, c.sessionId).version, version + 1); assert.throws(() => f.write('release', { ...before.payload, reason: 'TEST stale work preview', previewToken: before.preview.token, confirmed: true, departed: true, cleared: true, exception: false }), /changed/);
    transaction(f.db, () => recordSessionWorkInTransaction(f.db, config, { orderId: 'chain-b', reference: 'TEST conflicting evidence', unresolvedKitchen: 0, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [{ ...shared, balancePaise: 0 }], evidence: 'simulation' }, 1, f.command));
    const latest = f.review('release', c.sessionId); assert.equal(latest.preview.work.complete, false); assert.equal(latest.preview.exceptionAllowed, false); assert.ok(latest.preview.blockers.includes('Linked work verification is incomplete.'));
  } finally { f.db.close(); }
});

test('a merge beyond the grid guest bound rejects without leaving unreadable saved occupancy', () => {
  const f = fixture(); try {
    const settings = structuredClone(f.settings); settings.tables = Array.from({ length: 12 }, (_, i) => ({ id: `large-${i}`, label: `TEST Large ${i}`, capacity: 100, zone: null, active: true })); settings.tables.push(...f.settings.tables); f.save(settings, 1);
    const a = f.write('seat', f.seatInput(settings.tables.slice(0, 6).map(t => t.id), 600)), b = f.write('seat', f.seatInput(settings.tables.slice(6, 12).map(t => t.id), 600));
    const version = tableGridVersion(f.db); assert.throws(() => f.review('merge', a.sessionId, { targetSessionId: b.sessionId, expectedTargetVersion: 1 }), /1000 guests/); assert.equal(tableGridVersion(f.db), version); assert.equal(readTableGrid(f.db, config, f.owner.sessionToken, f.ctx).tables.filter(t => t.session).length, 12); assert.equal(sessionRecord(f.db, a.sessionId).status, 'open'); assert.equal(sessionRecord(f.db, b.sessionId).status, 'open');
  } finally { f.db.close(); }
});
