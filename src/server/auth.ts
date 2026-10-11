import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { AppError } from './errors.js';
import { appendAudit, type CommandContext } from './db/commands.js';
import { transaction } from './db/database.js';
import type {
  ApprovalBinding,
  AuthResult,
  Capability,
  CredentialKind,
  SessionView,
  SetupStatus,
  StaffRole,
  StaffSummary,
} from '../shared/auth-contracts.js';

const credentialParameters = { N: 32_768, r: 8, p: 3, keyLength: 32 } as const;
const credentialMaxMemory = 128 * 1024 * 1024;
const loginIdSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,31}$/);
const displayNameSchema = z.string().trim().min(2).max(80).regex(/^[^\u0000-\u001f\u007f]+$/);
const deviceSchema = z.string().trim().min(2).max(80).regex(/^[^\u0000-\u001f\u007f]+$/);
const bindingSchema = z.object({
  action: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/),
  entityId: z.string().min(1).max(128),
  entityVersion: z.number().int().positive(),
  amountPaise: z.number().int().nonnegative().safe().optional(),
  reason: z.string().trim().min(3).max(500),
}).strict();

const roleCapabilities: Record<StaffRole, Capability[]> = {
  owner: ['staff.manage', 'sessions.revoke', 'approvals.grant', 'settings.view', 'settings.manage', 'orders.manage', 'kitchen.manage', 'billing.manage', 'reports.view', 'business-day.view', 'business-day.open', 'tables.view', 'tables.manage', 'backups.manage'],
  operator: ['orders.manage', 'billing.manage', 'business-day.view', 'business-day.open', 'tables.view', 'tables.manage'],
  kitchen: ['kitchen.manage'],
};

const dummyHash = hashCredential('TEST-DUMMY-NOT-A-REAL-CREDENTIAL-42!');
const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
const csrfForSession = (sessionToken: string) => createHash('sha256').update('rms-csrf-v1\0').update(sessionToken).digest('base64url');
const addMinutes = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
const addHours = (iso: string, hours: number) => new Date(new Date(iso).getTime() + hours * 3_600_000).toISOString();

export interface AuthContext {
  requestId: string;
  sourceHash: string;
  now?: () => string;
  id?: () => string;
}

function now(context?: AuthContext) { return context?.now?.() ?? new Date().toISOString(); }
function id(context?: AuthContext) { return context?.id?.() ?? randomUUID(); }

export function hashCredential(credential: string) {
  const salt = randomBytes(16);
  const derived = scryptSync(credential, salt, credentialParameters.keyLength, {
    N: credentialParameters.N,
    r: credentialParameters.r,
    p: credentialParameters.p,
    maxmem: credentialMaxMemory,
  });
  return `scrypt$${credentialParameters.N}$${credentialParameters.r}$${credentialParameters.p}$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export function verifyCredential(credential: string, encoded: string) {
  try {
    const [algorithm, n, r, p, saltValue, hashValue] = encoded.split('$');
    if (algorithm !== 'scrypt' || !n || !r || !p || !saltValue || !hashValue) return false;
    const expected = Buffer.from(hashValue, 'base64');
    const actual = scryptSync(credential, Buffer.from(saltValue, 'base64'), expected.length, {
      N: Number(n), r: Number(r), p: Number(p), maxmem: credentialMaxMemory,
    });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch { return false; }
}

function validateCredential(kind: CredentialKind, credential: unknown) {
  if (typeof credential !== 'string') throw new AppError('INVALID_CREDENTIAL', 422, 'Enter a valid credential.');
  if (kind === 'pin') {
    if (!/^\d{6,12}$/.test(credential) || /^(\d)\1+$/.test(credential)) throw new AppError('INVALID_CREDENTIAL', 422, 'Use a 6–12 digit PIN that is not one repeated digit.');
    return credential;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(pattern => pattern.test(credential)).length;
  if (credential.length < 12 || credential.length > 128 || classes < 3) throw new AppError('INVALID_CREDENTIAL', 422, 'Use 12–128 characters with at least three character types.');
  return credential;
}

function staffRow(row: Record<string, unknown>): StaffSummary {
  return {
    id: String(row.id), loginId: String(row.login_id), displayName: String(row.display_name),
    role: row.role as StaffRole, credentialKind: row.credential_kind as CredentialKind,
    active: Boolean(row.active), lockedUntil: row.locked_until ? String(row.locked_until) : null,
    activeSessions: Number(row.active_sessions ?? 0),
  };
}

function recordAttempt(db: DatabaseSync, context: AuthContext, row: Record<string, unknown> | undefined, loginKey: string, succeeded: boolean, code: string, timestamp: string) {
  db.prepare('INSERT INTO auth_attempts (id,staff_id,login_key,source_hash,succeeded,result_code,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id(context), row?.id ? String(row.id) : null, loginKey, context.sourceHash, succeeded ? 1 : 0, code, timestamp);
}

function activeLockUntil(row: Record<string, unknown> | undefined, timestamp: string) {
  return row?.locked_until && String(row.locked_until) > timestamp ? String(row.locked_until) : null;
}

function accountLockedError(lockedUntil: string, timestamp: string) {
  const seconds = Math.max(1, Math.ceil((new Date(lockedUntil).getTime() - new Date(timestamp).getTime()) / 1000));
  return new AppError('ACCOUNT_LOCKED', 423, 'This account is temporarily locked. Ask the owner for help or wait before retrying.', false, seconds);
}

function rejectCredential(
  db: DatabaseSync,
  config: Config,
  context: AuthContext,
  row: Record<string, unknown> | undefined,
  loginKey: string,
  timestamp: string,
  resultCode: string,
  errorCode: string,
  message: string,
): never {
  const existingLock = activeLockUntil(row, timestamp);
  if (existingLock) {
    transaction(db, () => recordAttempt(db, context, row, loginKey, false, 'ACCOUNT_LOCKED', timestamp));
    throw accountLockedError(existingLock, timestamp);
  }
  let lockedUntil: string | null = null;
  transaction(db, () => {
    if (row && row.active) {
      const failures = row.locked_until ? 1 : Number(row.failed_attempts) + 1;
      lockedUntil = failures >= config.auth.maxFailures ? addMinutes(timestamp, config.auth.lockoutMinutes) : null;
      db.prepare('UPDATE staff SET failed_attempts=?, locked_until=?, updated_at=? WHERE id=?').run(failures, lockedUntil, timestamp, String(row.id));
    }
    recordAttempt(db, context, row, loginKey, false, resultCode, timestamp);
  });
  if (lockedUntil) throw accountLockedError(lockedUntil, timestamp);
  throw new AppError(errorCode, 401, message);
}

function auditContext(actorId: string, context: AuthContext): CommandContext {
  return { actorId, requestId: context.requestId, requestKey: randomUUID(), authorize: () => {}, now: context.now, id: context.id };
}

export function setupStatus(db: DatabaseSync, config: Config): SetupStatus {
  const ownerConfigured = Number(db.prepare("SELECT COUNT(*) AS n FROM staff WHERE role='owner'").get()?.n) > 0;
  return {
    ownerConfigured,
    productionActivation: !ownerConfigured ? 'pending-owner' : config.environment === 'production' ? 'configuration-required' : 'development-only',
    defaults: { maxFailures: 5, lockoutMinutes: config.auth.lockoutMinutes, idleMinutes: config.auth.idleMinutes },
  };
}

export function bootstrapOwner(db: DatabaseSync, config: Config, raw: unknown, context: AuthContext): AuthResult {
  if (Number(db.prepare("SELECT COUNT(*) AS n FROM staff WHERE role='owner'").get()?.n) > 0) throw new AppError('SETUP_COMPLETE', 409, 'Owner setup is already complete.');
  const input = z.object({ loginId: loginIdSchema, displayName: displayNameSchema, credential: z.string(), deviceLabel: deviceSchema }).strict().parse(raw);
  const credential = validateCredential('password', input.credential);
  const credentialHash = hashCredential(credential);
  const timestamp = now(context);
  const ownerId = id(context);
  transaction(db, () => {
    if (Number(db.prepare("SELECT COUNT(*) AS n FROM staff WHERE role='owner'").get()?.n) > 0) throw new AppError('SETUP_COMPLETE', 409, 'Owner setup is already complete.');
    db.prepare(`INSERT INTO staff (id,display_name,role,credential_hash,active,login_id,credential_kind,credential_version,failed_attempts,updated_at)
      VALUES (?,?,'owner',?,1,?,'password',1,0,?)`).run(ownerId, input.displayName, credentialHash, input.loginId, timestamp);
    appendAudit(db, auditContext(ownerId, context), { action: 'staff.owner_bootstrap', entityId: ownerId, reason: 'Initial owner configured locally' });
  });
  return createSession(db, config, ownerId, input.deviceLabel, timestamp, context);
}

function createSession(db: DatabaseSync, config: Config, staffId: string, deviceLabel: string, timestamp: string, context: AuthContext): AuthResult {
  const token = randomBytes(32).toString('base64url');
  const csrf = csrfForSession(token);
  const sessionId = id(context);
  const row = db.prepare('SELECT * FROM staff WHERE id=?').get(staffId) as Record<string, unknown>;
  const expiresAt = addHours(timestamp, config.auth.sessionHours);
  db.prepare(`INSERT INTO auth_sessions (id,token_hash,csrf_hash,staff_id,credential_version,device_label,created_at,last_seen_at,expires_at)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(sessionId, hashToken(token), hashToken(csrf), staffId, Number(row.credential_version), deviceLabel, timestamp, timestamp, expiresAt);
  const staff = staffRow({ ...row, active_sessions: 1 });
  return { authenticated: true, locked: false, csrfToken: csrf, sessionToken: token, sessionId, expiresAt, idleMinutes: config.auth.idleMinutes, staff, capabilities: roleCapabilities[staff.role] };
}

export function login(db: DatabaseSync, config: Config, raw: unknown, context: AuthContext): AuthResult {
  const input = z.object({ loginId: loginIdSchema, credential: z.string().min(1).max(128), deviceLabel: deviceSchema }).strict().parse(raw);
  const timestamp = now(context);
  const row = db.prepare('SELECT * FROM staff WHERE lower(login_id)=?').get(input.loginId) as Record<string, unknown> | undefined;
  const existingLock = activeLockUntil(row, timestamp);
  if (existingLock) {
    transaction(db, () => recordAttempt(db, context, row, input.loginId, false, 'ACCOUNT_LOCKED', timestamp));
    throw accountLockedError(existingLock, timestamp);
  }
  const verified = verifyCredential(input.credential, row ? String(row.credential_hash) : dummyHash);
  if (!row || !row.active || !verified) {
    rejectCredential(db, config, context, row, input.loginId, timestamp, row && !row.active ? 'ACCOUNT_DISABLED' : 'AUTH_FAILED', 'AUTH_FAILED', 'The staff ID or credential was not accepted.');
  }
  return transaction(db, () => {
    db.prepare('UPDATE staff SET failed_attempts=0, locked_until=NULL, updated_at=? WHERE id=?').run(timestamp, String(row.id));
    recordAttempt(db, context, row, input.loginId, true, 'AUTHENTICATED', timestamp);
    return createSession(db, config, String(row.id), input.deviceLabel, timestamp, context);
  });
}

interface SessionOptions { allowLocked?: boolean; rotateCsrf?: boolean; touch?: boolean }
export function readSession(db: DatabaseSync, config: Config, sessionToken: string, context: AuthContext, options: SessionOptions = {}): SessionView {
  const timestamp = now(context);
  const row = db.prepare(`SELECT s.*,u.login_id,u.display_name,u.role,u.credential_kind,u.active,u.locked_until,u.credential_version AS staff_credential_version,
    (SELECT COUNT(*) FROM auth_sessions a WHERE a.staff_id=u.id AND a.revoked_at IS NULL AND a.expires_at>?) AS active_sessions
    FROM auth_sessions s JOIN staff u ON u.id=s.staff_id WHERE s.token_hash=?`).get(timestamp, hashToken(sessionToken)) as Record<string, unknown> | undefined;
  if (!row || row.revoked_at || !row.active || Number(row.credential_version) !== Number(row.staff_credential_version)) throw new AppError('AUTH_REQUIRED', 401, 'Sign in to continue.');
  const idleExpired = new Date(timestamp).getTime() - new Date(String(row.last_seen_at)).getTime() > config.auth.idleMinutes * 60_000;
  if (String(row.expires_at) <= timestamp) {
    db.prepare('UPDATE auth_sessions SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(timestamp, String(row.id));
    throw new AppError('SESSION_EXPIRED', 401, 'Your session expired. Sign in again.');
  }
  let locked = Boolean(row.locked_at);
  if (idleExpired && !locked) {
    db.prepare('UPDATE auth_sessions SET locked_at=? WHERE id=? AND locked_at IS NULL').run(timestamp, String(row.id));
    locked = true;
  }
  if (locked && !options.allowLocked) throw new AppError('SESSION_LOCKED', 423, 'Unlock this session to continue.');
  const csrf = options.rotateCsrf ? csrfForSession(sessionToken) : '';
  if (options.rotateCsrf) {
    if (locked) db.prepare('UPDATE auth_sessions SET csrf_hash=? WHERE id=?').run(hashToken(csrf), String(row.id));
    else db.prepare('UPDATE auth_sessions SET last_seen_at=?,csrf_hash=? WHERE id=?').run(timestamp, hashToken(csrf), String(row.id));
  } else if (options.touch !== false && !locked) db.prepare('UPDATE auth_sessions SET last_seen_at=? WHERE id=?').run(timestamp, String(row.id));
  const staff = staffRow({ ...row, id: row.staff_id });
  return {
    authenticated: true, locked, csrfToken: csrf, sessionId: String(row.id),
    expiresAt: String(row.expires_at), idleMinutes: config.auth.idleMinutes, staff, capabilities: roleCapabilities[staff.role],
  };
}

export function validateCsrf(db: DatabaseSync, sessionToken: string, csrfToken: string) {
  const row = db.prepare('SELECT csrf_hash FROM auth_sessions WHERE token_hash=?').get(hashToken(sessionToken));
  if (!row || !csrfToken || hashToken(csrfToken) !== row.csrf_hash) throw new AppError('CSRF_REJECTED', 403, 'Refresh the page before retrying this action.');
}

export function requireCapability(session: SessionView, capability: Capability) {
  if (!session.capabilities.includes(capability)) throw new AppError('FORBIDDEN', 403, 'You do not have permission for this action.');
}

export function logout(db: DatabaseSync, sessionToken: string, context: AuthContext) {
  db.prepare('UPDATE auth_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL').run(now(context), hashToken(sessionToken));
}

export function lockSession(db: DatabaseSync, sessionToken: string, context: AuthContext) {
  db.prepare('UPDATE auth_sessions SET locked_at=? WHERE token_hash=? AND revoked_at IS NULL').run(now(context), hashToken(sessionToken));
}

export function unlockSession(db: DatabaseSync, config: Config, sessionToken: string, credential: unknown, context: AuthContext): SessionView {
  readSession(db, config, sessionToken, context, { allowLocked: true, rotateCsrf: false, touch: false });
  const input = z.string().min(1).max(128).parse(credential);
  const row = db.prepare('SELECT s.id AS session_id,s.staff_id,u.* FROM auth_sessions s JOIN staff u ON u.id=s.staff_id WHERE s.token_hash=? AND s.revoked_at IS NULL')
    .get(hashToken(sessionToken)) as Record<string, unknown> | undefined;
  const timestamp = now(context);
  const loginKey = row ? String(row.login_id) : 'unknown-session';
  const existingLock = activeLockUntil(row, timestamp);
  if (existingLock) {
    transaction(db, () => recordAttempt(db, context, row, loginKey, false, 'ACCOUNT_LOCKED', timestamp));
    throw accountLockedError(existingLock, timestamp);
  }
  if (!row || !row.active || !verifyCredential(input, String(row.credential_hash))) {
    rejectCredential(db, config, context, row, loginKey, timestamp, row && !row.active ? 'ACCOUNT_DISABLED' : 'UNLOCK_AUTH_FAILED', 'AUTH_FAILED', 'The credential was not accepted.');
  }
  transaction(db, () => {
    db.prepare('UPDATE staff SET failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(timestamp, String(row.id));
    db.prepare('UPDATE auth_sessions SET locked_at=NULL,last_seen_at=? WHERE id=?').run(timestamp, String(row.session_id));
    recordAttempt(db, context, row, loginKey, true, 'SESSION_UNLOCKED', timestamp);
  });
  return readSession(db, config, sessionToken, context, { rotateCsrf: true });
}

export function listStaff(db: DatabaseSync, timestamp = new Date().toISOString()) {
  return db.prepare(`SELECT u.*,(SELECT COUNT(*) FROM auth_sessions s WHERE s.staff_id=u.id AND s.revoked_at IS NULL AND s.expires_at>?) AS active_sessions
    FROM staff u WHERE u.login_id IS NOT NULL ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'operator' THEN 1 ELSE 2 END,display_name`).all(timestamp).map(row => staffRow(row));
}

export function createStaff(db: DatabaseSync, actor: SessionView, raw: unknown, context: AuthContext): StaffSummary {
  requireCapability(actor, 'staff.manage');
  const input = z.object({ loginId: loginIdSchema, displayName: displayNameSchema, role: z.enum(['operator','kitchen']), credentialKind: z.enum(['password','pin']), credential: z.string() }).strict().parse(raw);
  if (input.role === 'kitchen' && input.credentialKind !== 'pin') throw new AppError('INVALID_CREDENTIAL', 422, 'Kitchen access uses an identified staff PIN.');
  const credential = validateCredential(input.credentialKind, input.credential);
  const timestamp = now(context); const staffId = id(context);
  return transaction(db, () => {
    try {
      db.prepare(`INSERT INTO staff (id,display_name,role,credential_hash,active,login_id,credential_kind,credential_version,failed_attempts,updated_at)
        VALUES (?,?,?,?,1,?,?,1,0,?)`).run(staffId, input.displayName, input.role, hashCredential(credential), input.loginId, input.credentialKind, timestamp);
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE')) throw new AppError('LOGIN_ID_EXISTS', 409, 'That staff ID is already in use.');
      throw error;
    }
    appendAudit(db, auditContext(actor.staff.id, context), { action: 'staff.created', entityId: staffId, reason: `Created ${input.role} account` });
    return staffRow({ id: staffId, login_id: input.loginId, display_name: input.displayName, role: input.role, credential_kind: input.credentialKind, active: 1, locked_until: null, active_sessions: 0 });
  });
}

function getTarget(db: DatabaseSync, staffId: string) {
  const row = db.prepare('SELECT * FROM staff WHERE id=? AND login_id IS NOT NULL').get(staffId) as Record<string, unknown> | undefined;
  if (!row) throw new AppError('NOT_FOUND', 404, 'Staff account not found.');
  return row;
}

export function setStaffActive(db: DatabaseSync, actor: SessionView, staffId: string, active: unknown, reason: unknown, context: AuthContext) {
  requireCapability(actor, 'staff.manage');
  const target = getTarget(db, staffId);
  if (target.role === 'owner' || staffId === actor.staff.id) throw new AppError('FORBIDDEN', 403, 'The active owner cannot be disabled here.');
  const checkedActive = z.boolean().parse(active);
  const checkedReason = z.string().trim().min(3).max(500).parse(reason);
  const timestamp = now(context);
  transaction(db, () => {
    db.prepare('UPDATE staff SET active=?,disabled_reason=?,updated_at=? WHERE id=?').run(checkedActive ? 1 : 0, checkedActive ? null : checkedReason, timestamp, staffId);
    if (!checkedActive) db.prepare('UPDATE auth_sessions SET revoked_at=?,revoked_by=? WHERE staff_id=? AND revoked_at IS NULL').run(timestamp, actor.staff.id, staffId);
    appendAudit(db, auditContext(actor.staff.id, context), { action: checkedActive ? 'staff.enabled' : 'staff.disabled', entityId: staffId, reason: checkedReason });
  });
}

export function resetStaffCredential(db: DatabaseSync, actor: SessionView, staffId: string, credential: unknown, context: AuthContext) {
  requireCapability(actor, 'staff.manage');
  const target = getTarget(db, staffId);
  if (target.role === 'owner') throw new AppError('FORBIDDEN', 403, 'Owner recovery requires the documented owner-verification procedure.');
  const checked = validateCredential(target.credential_kind as CredentialKind, credential);
  const timestamp = now(context);
  transaction(db, () => {
    db.prepare('UPDATE staff SET credential_hash=?,credential_version=credential_version+1,failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?')
      .run(hashCredential(checked), timestamp, staffId);
    db.prepare('UPDATE auth_sessions SET revoked_at=?,revoked_by=? WHERE staff_id=? AND revoked_at IS NULL').run(timestamp, actor.staff.id, staffId);
    appendAudit(db, auditContext(actor.staff.id, context), { action: 'staff.credential_reset', entityId: staffId, reason: 'Owner-assisted staff credential reset' });
  });
}

export function unlockStaff(db: DatabaseSync, actor: SessionView, staffId: string, reason: unknown, context: AuthContext) {
  requireCapability(actor, 'staff.manage');
  const target = getTarget(db, staffId);
  if (target.role === 'owner') throw new AppError('FORBIDDEN', 403, 'Owner recovery requires the documented owner-verification procedure.');
  const checkedReason = z.string().trim().min(3).max(500).parse(reason);
  transaction(db, () => {
    db.prepare('UPDATE staff SET failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(now(context), staffId);
    appendAudit(db, auditContext(actor.staff.id, context), { action: 'staff.unlocked', entityId: staffId, reason: checkedReason });
  });
}

export function revokeStaffSessions(db: DatabaseSync, actor: SessionView, staffId: string, reason: unknown, context: AuthContext) {
  requireCapability(actor, 'sessions.revoke');
  getTarget(db, staffId);
  const checkedReason = z.string().trim().min(3).max(500).parse(reason);
  const timestamp = now(context);
  transaction(db, () => {
    db.prepare('UPDATE auth_sessions SET revoked_at=?,revoked_by=? WHERE staff_id=? AND revoked_at IS NULL AND id<>?').run(timestamp, actor.staff.id, staffId, actor.sessionId);
    appendAudit(db, auditContext(actor.staff.id, context), { action: 'sessions.revoked', entityId: staffId, reason: checkedReason });
  });
}

export function grantApproval(db: DatabaseSync, config: Config, requester: SessionView, approverLoginId: unknown, approverCredential: unknown, rawBinding: unknown, context: AuthContext) {
  const loginKey = loginIdSchema.parse(approverLoginId);
  const credential = z.string().min(1).max(128).parse(approverCredential);
  const binding = bindingSchema.parse(rawBinding);
  const approverRow = db.prepare("SELECT * FROM staff WHERE lower(login_id)=? AND role='owner'").get(loginKey) as Record<string, unknown> | undefined;
  const timestamp = now(context);
  const existingLock = activeLockUntil(approverRow, timestamp);
  if (existingLock) {
    transaction(db, () => recordAttempt(db, context, approverRow, loginKey, false, 'ACCOUNT_LOCKED', timestamp));
    throw accountLockedError(existingLock, timestamp);
  }
  if (!approverRow || !approverRow.active || !verifyCredential(credential, String(approverRow.credential_hash))) {
    rejectCredential(db, config, context, approverRow, loginKey, timestamp, approverRow && !approverRow.active ? 'ACCOUNT_DISABLED' : 'APPROVAL_AUTH_FAILED', 'APPROVAL_AUTH_FAILED', 'The approving owner credential was not accepted.');
  }
  const rawToken = randomBytes(32).toString('base64url'); const approvalId = id(context);
  transaction(db, () => {
    db.prepare('UPDATE staff SET failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(timestamp, String(approverRow.id));
    recordAttempt(db, context, approverRow, loginKey, true, 'APPROVAL_AUTHENTICATED', timestamp);
    db.prepare(`INSERT INTO approval_grants (id,token_hash,requester_id,approver_id,action,entity_id,entity_version,amount_paise,reason,created_at,expires_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(approvalId, hashToken(rawToken), requester.staff.id, String(approverRow.id), binding.action, binding.entityId, binding.entityVersion, binding.amountPaise ?? null, binding.reason, timestamp, addMinutes(timestamp, 2));
    appendAudit(db, auditContext(requester.staff.id, context), {
      action: 'approval.granted',
      entityId: binding.entityId,
      approverId: String(approverRow.id),
      reason: binding.reason,
      approval: { approvalId, action: binding.action, entityVersion: binding.entityVersion, amountPaise: binding.amountPaise ?? null },
    });
  });
  return { approvalToken: rawToken, approvalId, expiresAt: addMinutes(timestamp, 2), binding };
}

export function consumeApproval(db: DatabaseSync, approvalToken: string, requesterId: string, rawBinding: ApprovalBinding, context: AuthContext) {
  return transaction(db, () => consumeApprovalInTransaction(db, approvalToken, requesterId, rawBinding, context));
}

// Operational commands consume the grant inside the same transaction as the domain write.
export function consumeApprovalInTransaction(db: DatabaseSync, approvalToken: string, requesterId: string, rawBinding: ApprovalBinding, context: AuthContext) {
  if (!db.isTransaction) throw new Error('Approval consumption requires an active command transaction.');
  const binding = bindingSchema.parse(rawBinding);
  const timestamp = now(context);
  const consume = () => {
    const row = db.prepare('SELECT * FROM approval_grants WHERE token_hash=?').get(hashToken(approvalToken)) as Record<string, unknown> | undefined;
    const matches = row && row.requester_id === requesterId && row.action === binding.action && row.entity_id === binding.entityId
      && Number(row.entity_version) === binding.entityVersion && (row.amount_paise ?? null) === (binding.amountPaise ?? null)
      && row.reason === binding.reason;
    const approver = row && db.prepare('SELECT active,role,locked_until FROM staff WHERE id=?').get(String(row.approver_id));
    if (!matches || row!.consumed_at || String(row!.expires_at) <= timestamp || !approver?.active || approver.role !== 'owner' || (approver.locked_until && String(approver.locked_until) > timestamp)) throw new AppError('APPROVAL_REQUIRED', 403, 'A fresh approval for this exact action is required.');
    db.prepare('UPDATE approval_grants SET consumed_at=? WHERE id=? AND consumed_at IS NULL').run(timestamp, String(row!.id));
    return { approvalId: String(row!.id), approverId: String(row!.approver_id) };
  };
  return consume();
}
