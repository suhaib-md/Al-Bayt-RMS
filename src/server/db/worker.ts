import { parentPort, workerData } from 'node:worker_threads';
import { openDatabase, migrate, assertSchema } from './database.js';
import { getHealth } from '../health.js';
import { acquireOwnership } from './ownership.js';
import type { Config } from '../config.js';
import { retryBusy } from './commands.js';
import { AppError, safeError } from '../errors.js';
import {
  bootstrapOwner, createStaff, grantApproval, listStaff, lockSession, login, logout, readSession,
  resetStaffCredential, revokeStaffSessions, setStaffActive, setupStatus, unlockSession, unlockStaff, validateCsrf,
  type AuthContext,
} from '../auth.js';

const config = workerData as Config;
const release = acquireOwnership(config.databasePath);
const db = (() => { try { return openDatabase(config.databasePath); } catch (error) { release(); throw error; } })();
try {
  if (config.environment === 'production') assertSchema(db, config.environment);
  else migrate(db, config.environment);
} catch (error) { db.close(); release(); throw error; }
let queue = Promise.resolve();

interface Message { id: number; type: string; [key: string]: unknown }
function context(message: Message) { return message.context as AuthContext; }
function token(message: Message) { return String(message.sessionToken ?? ''); }
function csrf(message: Message) { return String(message.csrfToken ?? ''); }
function protectedSession(message: Message) {
  validateCsrf(db, token(message), csrf(message));
  return readSession(db, config, token(message), context(message), { allowLocked: false, touch: true });
}

async function execute(message: Message) {
  switch (message.type) {
    case 'health': return retryBusy(() => getHealth(db, config));
    case 'setupStatus': return setupStatus(db, config);
    case 'bootstrapOwner': return bootstrapOwner(db, config, message.input, context(message));
    case 'login': return login(db, config, message.input, context(message));
    case 'session': return readSession(db, config, token(message), context(message), {
      allowLocked: Boolean(message.allowLocked),
      rotateCsrf: message.rotateCsrf !== false,
      touch: message.touch !== false,
    });
    case 'logout': validateCsrf(db, token(message), csrf(message)); return logout(db, token(message), context(message));
    case 'lock': protectedSession(message); return lockSession(db, token(message), context(message));
    case 'unlock': validateCsrf(db, token(message), csrf(message)); return unlockSession(db, config, token(message), message.credential, context(message));
    case 'listStaff': {
      const session = readSession(db, config, token(message), context(message), { allowLocked: false, touch: true });
      if (!session.capabilities.includes('staff.manage')) throw new AppError('FORBIDDEN', 403, 'You do not have permission for this action.');
      return listStaff(db);
    }
    case 'createStaff': return createStaff(db, protectedSession(message), message.input, context(message));
    case 'setStaffActive': return setStaffActive(db, protectedSession(message), String(message.staffId), message.active, message.reason, context(message));
    case 'resetStaffCredential': return resetStaffCredential(db, protectedSession(message), String(message.staffId), message.credential, context(message));
    case 'unlockStaff': return unlockStaff(db, protectedSession(message), String(message.staffId), message.reason, context(message));
    case 'revokeStaffSessions': return revokeStaffSessions(db, protectedSession(message), String(message.staffId), message.reason, context(message));
    case 'grantApproval': return grantApproval(db, config, protectedSession(message), message.approverLoginId, message.approverCredential, message.binding, context(message));
    case 'close': db.close(); release(); return null;
    default: throw new AppError('NOT_FOUND', 404, 'Operation not implemented.');
  }
}

parentPort!.on('message', (message: Message) => { queue = queue.then(async () => {
  try {
    parentPort!.postMessage({ id: message.id, result: await execute(message) });
    if (message.type === 'close') parentPort!.close();
  }
  catch (error) {
    const safe = safeError(error);
    parentPort!.postMessage({ id: message.id, error: { code: safe.code, status: safe.status, message: safe.message, retryable: safe.retryable, retryAfterSeconds: safe.retryAfterSeconds } });
  }
}); });
