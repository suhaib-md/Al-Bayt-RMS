import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { readConfig } from '../src/server/config.js';
import {
  bootstrapOwner, consumeApproval, createStaff, grantApproval, hashCredential, listStaff, lockSession, login,
  readSession, resetStaffCredential, setStaffActive, setupStatus, unlockSession, unlockStaff, validateCsrf,
  verifyCredential, type AuthContext,
} from '../src/server/auth.js';

function context(clock: { value: string }, prefix = 'auth'): AuthContext {
  let sequence = 0;
  return { requestId: `${prefix}-request`, sourceHash: `${prefix}-source`, now: () => clock.value, id: () => `${prefix}-${++sequence}` };
}

const config = readConfig({ RMS_ENV: 'test', RMS_AUTH_IDLE_MINUTES: '10', RMS_AUTH_LOCKOUT_MINUTES: '15', RMS_AUTH_SESSION_HOURS: '8' });
const ownerInput = { loginId: 'test.owner', displayName: 'TEST Owner', credential: 'TEST-Owner-Strong-42!', deviceLabel: 'TEST Counter' };

test('owner bootstrap is one-time, hashed and session protected', () => {
  const db = openDatabase(':memory:'); const clock = { value: '2026-09-30T10:00:00.000Z' }; const ctx = context(clock, 'bootstrap');
  try {
    migrate(db, 'test');
    assert.equal(setupStatus(db, config).ownerConfigured, false);
    const owner = bootstrapOwner(db, config, ownerInput, ctx);
    assert.equal(owner.staff.role, 'owner');
    assert.equal(owner.capabilities.includes('staff.manage'), true);
    assert.equal(setupStatus(db, config).productionActivation, 'development-only');
    const stored = String(db.prepare("SELECT credential_hash FROM staff WHERE role='owner'").get()?.credential_hash);
    assert.equal(stored.includes(ownerInput.credential), false);
    assert.equal(stored.startsWith('scrypt$'), true);
    assert.throws(() => bootstrapOwner(db, config, { ...ownerInput, loginId: 'other.owner' }, context(clock, 'second')), /already complete/);
    assert.throws(() => validateCsrf(db, owner.sessionToken, 'wrong'), /Refresh the page/);
    validateCsrf(db, owner.sessionToken, owner.csrfToken);
    lockSession(db, owner.sessionToken, ctx);
    assert.throws(() => readSession(db, config, owner.sessionToken, ctx, { allowLocked: false }), /Unlock/);
    const unlocked = unlockSession(db, config, owner.sessionToken, ownerInput.credential, ctx);
    assert.equal(unlocked.locked, false);
    const lastSeen = db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(owner.sessionId)?.last_seen_at;
    clock.value = '2026-09-30T10:05:00.000Z';
    const passiveCheck = readSession(db, config, owner.sessionToken, ctx, { rotateCsrf: false, touch: false });
    assert.equal(passiveCheck.csrfToken, '');
    assert.equal(db.prepare('SELECT last_seen_at FROM auth_sessions WHERE id=?').get(owner.sessionId)?.last_seen_at, lastSeen);
    const refreshed = readSession(db, config, owner.sessionToken, ctx, { rotateCsrf: true });
    assert.equal(refreshed.csrfToken, unlocked.csrfToken);
    validateCsrf(db, owner.sessionToken, unlocked.csrfToken);
    clock.value = '2026-09-30T10:16:01.000Z';
    assert.throws(() => readSession(db, config, owner.sessionToken, ctx), /Unlock/);
    assert.equal(readSession(db, config, owner.sessionToken, ctx, { allowLocked: true, rotateCsrf: true }).locked, true);
    clock.value = '2026-09-30T18:00:01.000Z';
    assert.throws(() => readSession(db, config, owner.sessionToken, ctx, { allowLocked: true }), /expired/);
  } finally { db.close(); }
});

test('staff lifecycle, five-failure lockout, reset and disable preserve attribution', () => {
  const db = openDatabase(':memory:'); const clock = { value: '2026-09-30T10:00:00.000Z' }; const ownerCtx = context(clock, 'owner');
  try {
    migrate(db, 'test');
    const owner = bootstrapOwner(db, config, ownerInput, ownerCtx);
    const operator = createStaff(db, owner, { loginId: 'test.counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, context(clock, 'create'));
    assert.equal(operator.role, 'operator');
    for (let attempt = 1; attempt <= 4; attempt++) assert.throws(() => login(db, config, { loginId: 'test.counter', credential: '000000', deviceLabel: 'TEST Till' }, context(clock, `bad-${attempt}`)), /not accepted/);
    assert.throws(() => login(db, config, { loginId: 'test.counter', credential: '000000', deviceLabel: 'TEST Till' }, context(clock, 'bad-5')), /temporarily locked/);
    assert.equal(listStaff(db).find(staff => staff.id === operator.id)?.lockedUntil, '2026-09-30T10:15:00.000Z');
    clock.value = '2026-09-30T10:16:00.000Z';
    assert.throws(() => login(db, config, { loginId: 'test.counter', credential: '000000', deviceLabel: 'TEST Till' }, context(clock, 'bad-after-expiry')), /not accepted/);
    const restartedWindow = db.prepare('SELECT failed_attempts,locked_until FROM staff WHERE id=?').get(operator.id);
    assert.equal(restartedWindow?.failed_attempts, 1);
    assert.equal(restartedWindow?.locked_until, null);
    unlockStaff(db, owner, operator.id, 'TEST verified staff unlock', context(clock, 'unlock'));
    const operatorSession = login(db, config, { loginId: 'test.counter', credential: '246810', deviceLabel: 'TEST Till' }, context(clock, 'good'));
    assert.equal(operatorSession.capabilities.includes('staff.manage'), false);
    assert.throws(() => createStaff(db, operatorSession, { loginId: 'bad.actor', displayName: 'Bad Actor', role: 'operator', credentialKind: 'pin', credential: '135790' }, context(clock, 'denied')), /permission/);
    resetStaffCredential(db, owner, operator.id, '135790', context(clock, 'reset'));
    assert.throws(() => readSession(db, config, operatorSession.sessionToken, context(clock, 'revoked')), /Sign in/);
    assert.throws(() => login(db, config, { loginId: 'test.counter', credential: '246810', deviceLabel: 'TEST Till' }, context(clock, 'old-pin')), /not accepted/);
    const replacement = login(db, config, { loginId: 'test.counter', credential: '135790', deviceLabel: 'TEST Till' }, context(clock, 'new-pin'));
    setStaffActive(db, owner, operator.id, false, 'TEST staff disabled', context(clock, 'disable'));
    assert.throws(() => readSession(db, config, replacement.sessionToken, context(clock, 'disabled')), /Sign in/);
    assert.equal(db.prepare('SELECT display_name FROM staff WHERE id=?').get(operator.id)?.display_name, 'TEST Counter');
    assert.ok(Number(db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE entity_id=?').get(operator.id)?.n) >= 4);
    assert.throws(() => db.exec('DELETE FROM auth_attempts'), /append-only/);
  } finally { db.close(); }
});

test('fresh approval is bound to requester, action, entity, version and amount', () => {
  const db = openDatabase(':memory:'); const clock = { value: '2026-09-30T10:00:00.000Z' };
  try {
    migrate(db, 'test');
    const owner = bootstrapOwner(db, config, ownerInput, context(clock, 'approval-owner'));
    const operator = createStaff(db, owner, { loginId: 'test.approver-requester', displayName: 'TEST Requester', role: 'operator', credentialKind: 'pin', credential: '246810' }, context(clock, 'approval-create'));
    const requester = login(db, config, { loginId: operator.loginId, credential: '246810', deviceLabel: 'TEST Till' }, context(clock, 'approval-login'));
    const binding = { action: 'orders.cancel', entityId: 'test-order', entityVersion: 2, amountPaise: 5000, reason: 'TEST cancellation approval' };
    const approval = grantApproval(db, config, requester, ownerInput.loginId, ownerInput.credential, binding, context(clock, 'approval-grant'));
    assert.throws(() => consumeApproval(db, approval.approvalToken, requester.staff.id, { ...binding, amountPaise: 5001 }, context(clock, 'approval-mismatch')), /fresh approval/);
    assert.throws(() => consumeApproval(db, approval.approvalToken, requester.staff.id, { ...binding, reason: 'TEST different reason' }, context(clock, 'approval-reason-mismatch')), /fresh approval/);
    assert.throws(() => consumeApproval(db, approval.approvalToken, owner.staff.id, binding, context(clock, 'approval-requester-mismatch')), /fresh approval/);
    assert.equal(consumeApproval(db, approval.approvalToken, requester.staff.id, binding, context(clock, 'approval-consume')).approverId, owner.staff.id);
    assert.throws(() => consumeApproval(db, approval.approvalToken, requester.staff.id, binding, context(clock, 'approval-replay')), /fresh approval/);
    const audit = JSON.stringify(db.prepare('SELECT details_json FROM audit_events WHERE action=?').get('approval.granted'));
    assert.equal(audit.includes(ownerInput.credential), false);
    assert.equal(audit.includes(approval.approvalId), true);
    assert.throws(() => db.prepare('UPDATE approval_grants SET reason=? WHERE id=?').run('tampered', approval.approvalId), /immutable/);
    assert.throws(() => db.prepare('DELETE FROM approval_grants WHERE id=?').run(approval.approvalId), /append-only/);
  } finally { db.close(); }
});

test('unlock and approval credential checks share timed account lockout', () => {
  const db = openDatabase(':memory:'); const clock = { value: '2026-09-30T10:00:00.000Z' };
  try {
    migrate(db, 'test');
    const owner = bootstrapOwner(db, config, ownerInput, context(clock, 'exchange-owner'));
    lockSession(db, owner.sessionToken, context(clock, 'exchange-lock'));
    for (let attempt = 1; attempt <= 4; attempt++) {
      assert.throws(() => unlockSession(db, config, owner.sessionToken, 'wrong-credential', context(clock, `exchange-unlock-${attempt}`)), /not accepted/);
    }
    assert.throws(() => unlockSession(db, config, owner.sessionToken, 'wrong-credential', context(clock, 'exchange-unlock-5')), /temporarily locked/);
    assert.throws(() => unlockSession(db, config, owner.sessionToken, ownerInput.credential, context(clock, 'exchange-locked-correct')), /temporarily locked/);
    clock.value = '2026-09-30T10:16:00.000Z';
    const unlocked = unlockSession(db, config, owner.sessionToken, ownerInput.credential, context(clock, 'exchange-unlock-after-wait'));
    const requesterAccount = createStaff(db, unlocked, { loginId: 'test.exchange-requester', displayName: 'TEST Exchange Requester', role: 'operator', credentialKind: 'pin', credential: '246810' }, context(clock, 'exchange-create'));
    const requester = login(db, config, { loginId: requesterAccount.loginId, credential: '246810', deviceLabel: 'TEST Till' }, context(clock, 'exchange-login'));
    const binding = { action: 'orders.cancel', entityId: 'test-exchange-order', entityVersion: 1, reason: 'TEST shared lockout policy' };
    for (let attempt = 1; attempt <= 4; attempt++) {
      assert.throws(() => grantApproval(db, config, requester, ownerInput.loginId, 'wrong-credential', binding, context(clock, `exchange-approval-${attempt}`)), /not accepted/);
    }
    assert.throws(() => grantApproval(db, config, requester, ownerInput.loginId, 'wrong-credential', binding, context(clock, 'exchange-approval-5')), /temporarily locked/);
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE result_code IN ('UNLOCK_AUTH_FAILED','APPROVAL_AUTH_FAILED','ACCOUNT_LOCKED')").get()?.n) >= 10);
  } finally { db.close(); }
});

test('approval expires before use', () => {
  const db = openDatabase(':memory:'); const clock = { value: '2026-09-30T10:00:00.000Z' };
  try {
    migrate(db, 'test');
    const owner = bootstrapOwner(db, config, ownerInput, context(clock, 'expiry-owner'));
    const requesterAccount = createStaff(db, owner, { loginId: 'test.expiry-requester', displayName: 'TEST Expiry Requester', role: 'operator', credentialKind: 'pin', credential: '246810' }, context(clock, 'expiry-create'));
    const requester = login(db, config, { loginId: requesterAccount.loginId, credential: '246810', deviceLabel: 'TEST Till' }, context(clock, 'expiry-login'));
    const binding = { action: 'orders.cancel', entityId: 'test-expiry-order', entityVersion: 1, reason: 'TEST expiring approval' };
    const approval = grantApproval(db, config, requester, ownerInput.loginId, ownerInput.credential, binding, context(clock, 'expiry-grant'));
    clock.value = '2026-09-30T10:02:01.000Z';
    assert.throws(() => consumeApproval(db, approval.approvalToken, requester.staff.id, binding, context(clock, 'expiry-consume')), /fresh approval/);
  } finally { db.close(); }
});

test('credential hashing verifies exact values and rejects malformed hashes', () => {
  const encoded = hashCredential('TEST-Hash-Only-42!');
  assert.equal(verifyCredential('TEST-Hash-Only-42!', encoded), true);
  assert.equal(verifyCredential('wrong', encoded), false);
  assert.equal(verifyCredential('anything', 'not-a-hash'), false);
});
