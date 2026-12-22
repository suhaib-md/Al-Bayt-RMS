import { parentPort, workerData } from 'node:worker_threads';
import { openDatabase, migrate, assertSchema } from './database.js';
import { getHealth } from '../health.js';
import { acquireOwnership } from './ownership.js';
import type { Config } from '../config.js';
import { retryBusy } from './commands.js';
import { AppError, safeError } from '../errors.js';
import { readSettings, readSettingsRevision, saveSettings, settingsHistory } from '../settings.js';
import { readBusinessDay, openBusinessDay } from '../business-day.js';
import { dayCloseOperation, dayCloseOutcome, previewClose, readCash, readClose, readCloses } from '../day-close.js';
import { dayCursor } from '../day-scope.js';
import { readTableGrid } from '../tables.js';
import { mutateSession, previewSession, readSessionDetail, sessionHistory, tableGridVersion } from '../table-sessions.js';
import { readCatalogue, validateCatalogue, importCatalogue, setAvailability, setOverride, previewSelection, catalogueHistory } from '../catalogue.js';
import { mutateOrder, previewOrderCancellation, readOrder, listOrders, orderCursor, orderOutcome } from '../orders.js';
import { readKitchen, kitchenOperation, kitchenOutcome } from '../kitchen.js';
import { recoverInterruptedPrints, claimPrintJob, finishPrintJob, printCursor, type AdapterResult } from '../printing.js';
import { readBackups, backupOperation, backupTick, externalWork, finishExternalWork, recoverInterruptedBackups, type DestinationProbe } from '../backup.js';
import type { ExternalResult } from '../../shared/backup-contracts.js';
import { correctionOperation, correctionOutcome, previewCredit, readInvoiceCorrections } from '../corrections.js';
import { paymentOperation, paymentOutcome, paymentReview, readInvoicePayments } from '../payments.js';
import { billingOperation, billingOutcome, listInvoices, previewBill, readInvoice } from '../invoicing.js';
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
  recoverInterruptedPrints(db);
  recoverInterruptedBackups(db, config);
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
    case 'paymentOperation': return retryBusy(() => paymentOperation(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'paymentOutcome': return paymentOutcome(db, config, token(message), String(message.requestKey), context(message));
    case 'invoicePayments': return readInvoicePayments(db, config, token(message), String(message.invoiceId), context(message));
    case 'paymentReview': return paymentReview(db, config, token(message), context(message));
    case 'correctionOperation': return retryBusy(() => correctionOperation(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'correctionOutcome': return correctionOutcome(db, config, token(message), String(message.requestKey), context(message));
    case 'invoiceCorrections': return readInvoiceCorrections(db, config, token(message), String(message.invoiceId), context(message));
    case 'creditPreview': return previewCredit(db, config, token(message), csrf(message), message.input, context(message));
    case 'billingPreview': return retryBusy(() => previewBill(db, config, token(message), csrf(message), message.input, context(message)));
    case 'billingOperation': return retryBusy(() => billingOperation(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'billingOutcome': return billingOutcome(db, config, token(message), String(message.requestKey), context(message));
    case 'invoices': return listInvoices(db, config, token(message), message.filter as { before: number | undefined; query: string | null; tradingDate: string | null; status?: string }, context(message));
    case 'invoice': return readInvoice(db, config, token(message), String(message.invoiceId), context(message));
    case 'backups': return readBackups(db, config, token(message), message.before as number | undefined, context(message));
    case 'backupOperation': return backupOperation(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message));
    case 'backupTick': return backupTick(db, config);
    case 'backupExternalWork': return externalWork(db, config, message.probe as DestinationProbe);
    case 'finishBackupExternal': return finishExternalWork(db, message.result as ExternalResult);
    case 'kitchen': return readKitchen(db,config,token(message),message.before as number|undefined,message.jobsBefore as number|undefined,context(message));
    case 'kitchenOperation': return retryBusy(()=>kitchenOperation(db,config,token(message),csrf(message),String(message.requestKey ?? ''),String(message.operation),message.input,context(message)));
    case 'kitchenOutcome': return kitchenOutcome(db,config,token(message),String(message.requestKey),context(message));
    case 'claimPrint': return retryBusy(()=>claimPrintJob(db,config));
    case 'finishPrint': return retryBusy(()=>finishPrintJob(db,String(message.jobId),String(message.attemptId),message.adapterResult as AdapterResult));
    case 'orderDetail': return readOrder(db, config, token(message), String(message.orderId), message.before as number | undefined, context(message));
    case 'orders': return listOrders(db, config, token(message), String(message.filter), message.before as number | undefined, context(message));
    case 'orderOutcome': return orderOutcome(db, config, token(message), String(message.requestKey), context(message));
    case 'orderOperation': return retryBusy(() => message.operation === 'cancel-preview' ? previewOrderCancellation(db, config, token(message), csrf(message), message.input, context(message)) : mutateOrder(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'sessionOperation': return retryBusy(() => message.operation === 'preview' ? previewSession(db, config, token(message), csrf(message), message.input, context(message)) : mutateSession(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'sessionDetail': return readSessionDetail(db, config, token(message), String(message.sessionId), message.before as number | undefined, context(message));
    case 'sessionHistory': return sessionHistory(db, config, token(message), message.before as number | undefined, context(message));
    case 'tableGrid': return retryBusy(() => readTableGrid(db, config, token(message), context(message)));
    case 'dayCloseOperation': return retryBusy(() => dayCloseOperation(db, config, token(message), csrf(message), String(message.requestKey ?? ''), String(message.operation), message.input, context(message)));
    case 'dayCloseOutcome': return dayCloseOutcome(db, config, token(message), String(message.requestKey), context(message));
    case 'closePreview': return previewClose(db, config, token(message), csrf(message), message.input, context(message));
    case 'cash': return readCash(db, config, token(message), context(message));
    case 'closes': return readCloses(db, config, token(message), message.beforeOrdinal as number | undefined, context(message));
    case 'closeRecord': return readClose(db, config, token(message), String(message.closeId), context(message));
    case 'businessDay': return retryBusy(() => readBusinessDay(db, config, token(message), context(message)));
    case 'openBusinessDay': return retryBusy(() => openBusinessDay(db, config, token(message), csrf(message), String(message.requestKey ?? ''), message.input, context(message)));
    case 'health': return retryBusy(() => getHealth(db, config));
    case 'catalogue': return retryBusy(() => readCatalogue(db, config, token(message), context(message)));
    case 'catalogueHistory': return catalogueHistory(db, config, token(message), message.beforeVersion as number | undefined, context(message));
    case 'catalogueOperation': {
      const args = [db, config, token(message), csrf(message)] as const;
      const ctx = context(message);
      if (message.operation === 'validate') return validateCatalogue(...args, message.input, ctx);
      if (message.operation === 'preview') return retryBusy(() => previewSelection(...args, message.input, ctx));
      const fn = message.operation === 'import' ? importCatalogue : message.operation === 'availability' ? setAvailability : message.operation === 'override' ? setOverride : null;
      if (!fn) throw new AppError('NOT_FOUND', 404, 'Catalogue operation not found.');
      return retryBusy(() => fn(...args, String(message.requestKey ?? ''), message.input, ctx));
    }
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
    case 'settings': return readSettings(db, config, token(message), context(message));
    case 'settingsHistory': return settingsHistory(db, config, token(message), message.beforeVersion, context(message));
    case 'settingsRevision': return readSettingsRevision(db, config, token(message), String(message.revisionId), context(message));
    case 'saveSettings': return retryBusy(() => saveSettings(db, config, token(message), csrf(message), String(message.requestKey ?? ''), message.input, context(message)));
    case 'close': db.close(); release(); return null;
    default: throw new AppError('NOT_FOUND', 404, 'Operation not implemented.');
  }
}

parentPort!.on('message', (message: Message) => { queue = queue.then(async () => {
  try {
    const before = message.type === 'close' ? 0 : tableGridVersion(db);
    const beforeOrder = message.type === 'close' ? 0 : orderCursor(db);
    const beforeKitchen = message.type === 'close' ? 0 : printCursor(db);
    const beforeDay = message.type === 'close' ? 0 : dayCursor(db);
    const result = await execute(message);
    if (message.type !== 'close') { const version = tableGridVersion(db); if (version !== before) parentPort!.postMessage({ event: 'tables.changed', version }); }
    if (message.type !== 'close') { const version = orderCursor(db); if (version !== beforeOrder) parentPort!.postMessage({ event: 'orders.changed', version }); }
    if (message.type !== 'close') { const version = printCursor(db); if (version !== beforeKitchen) parentPort!.postMessage({ event: 'kitchen.changed', version }); }
    if (message.type !== 'close') { const version = dayCursor(db); if (version !== beforeDay) parentPort!.postMessage({ event: 'day.changed', version }); }
    parentPort!.postMessage({ id: message.id, result });
    if (message.type === 'close') parentPort!.close();
  }
  catch (error) {
    const safe = safeError(error);
    parentPort!.postMessage({ id: message.id, error: { code: safe.code, status: safe.status, message: safe.message, retryable: safe.retryable, retryAfterSeconds: safe.retryAfterSeconds, fieldErrors: safe.fieldErrors } });
  }
}); });
