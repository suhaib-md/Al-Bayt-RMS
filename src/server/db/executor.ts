import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import type { Config } from '../config.js';
import type { SystemHealth } from '../../shared/contracts.js';
import type { AuthResult, SessionView, SetupStatus, StaffSummary } from '../../shared/auth-contracts.js';
import { AppError } from '../errors.js';
import type { AuthContext } from '../auth.js';
import type { SettingsView, SettingsRevision, SettingsHistory } from '../../shared/settings-contracts.js';
import type { CatalogueView, CatalogueValidation, LineSnapshot } from '../../shared/catalogue-contracts.js';
import type { BusinessDay, BusinessDayView } from '../../shared/business-day-contracts.js';
import type { CashView, CloseHistory, ClosePreview, CloseRecord, DayCloseResult } from '../../shared/day-close-contracts.js';
import type { TableGridView } from '../../shared/table-contracts.js';
import type { SessionDetail, SessionMutationResult, SessionPreview } from '../../shared/session-contracts.js';
import type { OrderDetail, OrderList, OrderResult, CancellationPreview } from '../../shared/order-contracts.js';
import type { KitchenView, KitchenResult, AmendmentPreview, PrintJob } from '../../shared/kitchen-contracts.js';
import type { AdapterResult } from '../printing.js';
import type { BackupRun, BackupView, ExternalResult, ExternalWork } from '../../shared/backup-contracts.js';
import type { BillingPreview, BillingResult, InvoiceDetail, InvoiceList } from '../../shared/billing-contracts.js';
import type { InvoicePayments, PaymentResult, PaymentReview } from '../../shared/payment-contracts.js';
import type { CorrectionResult, CreditPreview, InvoiceCorrections } from '../../shared/correction-contracts.js';

type Request = { type: string; [key: string]: unknown };
interface SerializedError { code: string; status: number; message: string; retryable?: boolean; retryAfterSeconds?: number; fieldErrors?: Record<string, string> }

export interface DatabaseExecutor {
  paymentOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<PaymentResult>;
  paymentOutcome(sessionToken: string, requestKey: string, context: AuthContext): Promise<PaymentResult | null>;
  invoicePayments(sessionToken: string, invoiceId: string, context: AuthContext): Promise<InvoicePayments>;
  paymentReview(sessionToken: string, context: AuthContext): Promise<PaymentReview>;
  correctionOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<CorrectionResult>;
  correctionOutcome(sessionToken: string, requestKey: string, context: AuthContext): Promise<CorrectionResult | null>;
  invoiceCorrections(sessionToken: string, invoiceId: string, context: AuthContext): Promise<InvoiceCorrections>;
  creditPreview(sessionToken: string, csrfToken: string, input: unknown, context: AuthContext): Promise<CreditPreview>;
  billingPreview(sessionToken: string, csrfToken: string, input: unknown, context: AuthContext): Promise<BillingPreview>;
  billingOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<BillingResult>;
  billingOutcome(sessionToken: string, key: string, context: AuthContext): Promise<BillingResult | null>;
  invoices(sessionToken: string, filter: { before: number | undefined; query: string | null; tradingDate: string | null; status?: string }, context: AuthContext): Promise<InvoiceList>;
  invoice(sessionToken: string, id: string, context: AuthContext): Promise<InvoiceDetail>;
  backups(sessionToken: string, before: number | undefined, context: AuthContext): Promise<BackupView>;
  backupOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<BackupRun>;
  backupTick(): Promise<void>;
  backupExternalWork(probe: { available: boolean; device: number | null; present?: string[] }): Promise<ExternalWork>;
  finishBackupExternal(result: ExternalResult): Promise<void>;
  kitchen(sessionToken: string, before: number | undefined, jobsBefore: number | undefined, context: AuthContext): Promise<KitchenView>;
  kitchenOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<KitchenResult | AmendmentPreview>;
  kitchenOutcome(sessionToken: string, key: string, context: AuthContext): Promise<KitchenResult | null>;
  claimPrint(): Promise<{job: PrintJob; attemptId: string} | null>;
  finishPrint(id: string, attemptId: string, result: AdapterResult): Promise<PrintJob>;
  onKitchenChanged(listener: (cursor: number) => void): () => void;
  orderOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<OrderResult | CancellationPreview>;
  orderDetail(sessionToken: string, id: string, before: number | undefined, context: AuthContext): Promise<OrderDetail>;
  orders(sessionToken: string, filter: string, before: number | undefined, context: AuthContext): Promise<OrderList>;
  orderOutcome(sessionToken: string, key: string, context: AuthContext): Promise<OrderResult | null>;
  onOrdersChanged(listener: (cursor: number) => void): () => void;
  sessionOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<SessionMutationResult | SessionPreview>;
  sessionDetail(sessionToken: string, id: string, before: number | undefined, context: AuthContext): Promise<SessionDetail & { beforeVersion: number | null }>;
  sessionHistory(sessionToken: string, before: number | undefined, context: AuthContext): Promise<{ entries: { seq: number; sessionId: string; action: string; at: string }[]; beforeSeq: number | null }>;
  onTablesChanged(listener: (version: number) => void): () => void;
  tableGrid(sessionToken: string, context: AuthContext): Promise<TableGridView>;
  businessDay(sessionToken: string, context: AuthContext): Promise<BusinessDayView>;
  dayCloseOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<DayCloseResult>;
  dayCloseOutcome(sessionToken: string, requestKey: string, context: AuthContext): Promise<DayCloseResult | null>;
  closePreview(sessionToken: string, csrfToken: string, input: unknown, context: AuthContext): Promise<ClosePreview>;
  cash(sessionToken: string, context: AuthContext): Promise<CashView>;
  closes(sessionToken: string, beforeOrdinal: number | undefined, context: AuthContext): Promise<CloseHistory>;
  closeRecord(sessionToken: string, closeId: string, context: AuthContext): Promise<CloseRecord>;
  onDayChanged(listener: (cursor: number) => void): () => void;
  openBusinessDay(sessionToken: string, csrfToken: string, requestKey: string, input: unknown, context: AuthContext): Promise<BusinessDay>;
  health(): Promise<SystemHealth>;
  setupStatus(): Promise<SetupStatus>;
  bootstrapOwner(input: unknown, context: AuthContext): Promise<AuthResult>;
  login(input: unknown, context: AuthContext): Promise<AuthResult>;
  session(sessionToken: string, context: AuthContext, allowLocked?: boolean, rotateCsrf?: boolean, touch?: boolean): Promise<SessionView>;
  logout(sessionToken: string, csrfToken: string, context: AuthContext): Promise<void>;
  lock(sessionToken: string, csrfToken: string, context: AuthContext): Promise<void>;
  unlock(sessionToken: string, csrfToken: string, credential: unknown, context: AuthContext): Promise<SessionView>;
  listStaff(sessionToken: string, context: AuthContext): Promise<StaffSummary[]>;
  createStaff(sessionToken: string, csrfToken: string, input: unknown, context: AuthContext): Promise<StaffSummary>;
  setStaffActive(sessionToken: string, csrfToken: string, staffId: string, active: boolean, reason: unknown, context: AuthContext): Promise<void>;
  resetStaffCredential(sessionToken: string, csrfToken: string, staffId: string, credential: unknown, context: AuthContext): Promise<void>;
  unlockStaff(sessionToken: string, csrfToken: string, staffId: string, reason: unknown, context: AuthContext): Promise<void>;
  revokeStaffSessions(sessionToken: string, csrfToken: string, staffId: string, reason: unknown, context: AuthContext): Promise<void>;
  grantApproval(sessionToken: string, csrfToken: string, approverLoginId: unknown, approverCredential: unknown, binding: unknown, context: AuthContext): Promise<unknown>;
  settings(sessionToken: string, context: AuthContext): Promise<SettingsView>;
  settingsHistory(sessionToken: string, beforeVersion: number | undefined, context: AuthContext): Promise<SettingsHistory>;
  settingsRevision(sessionToken: string, id: string, context: AuthContext): Promise<SettingsRevision>;
  saveSettings(sessionToken: string, csrfToken: string, requestKey: string, input: unknown, context: AuthContext): Promise<SettingsRevision>;
  close(): Promise<void>;
  catalogue(sessionToken: string, context: AuthContext): Promise<CatalogueView>;
  catalogueOperation(sessionToken: string, csrfToken: string, requestKey: string, operation: string, input: unknown, context: AuthContext): Promise<CatalogueValidation | LineSnapshot | { version: number; revisionId: string }>;
  catalogueHistory(sessionToken: string, beforeVersion: number | undefined, context: AuthContext): Promise<{ revisions: { version: number; createdAt: string; action: string; reason: string }[]; beforeVersion: number | null }>;
}

export function createExecutor(config: Config): DatabaseExecutor {
  const compiled = new URL('./worker.js', import.meta.url);
  const source = new URL('./worker.ts', import.meta.url);
  const worker = existsSync(compiled) ? new Worker(compiled, { workerData: config }) : new Worker(`import('tsx/esm/api').then(async ({ register }) => { register(); await import(${JSON.stringify(source.href)}); });`, { eval: true, workerData: config });
  let sequence = 0;
  let stopped = false;
  let closing = false;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  const tableListeners = new Set<(version: number) => void>();
  const orderListeners = new Set<(cursor: number) => void>();
  const kitchenListeners = new Set<(cursor: number) => void>();
  const dayListeners = new Set<(cursor: number) => void>();
  function fail() {
    stopped = true;
    for (const p of pending.values()) p.reject(new AppError('DATABASE_UNAVAILABLE', 503, 'The local database is unavailable.', true));
    pending.clear();
  }
  worker.on('error', fail);
  worker.on('exit', fail);
  worker.on('message', ({ id, result, error, event, version }: { id: number; result?: unknown; error?: SerializedError; event?: string; version?: number }) => {
    if (event === 'tables.changed') { for (const listener of tableListeners) listener(version!); return; }
    if (event === 'orders.changed') { for (const listener of orderListeners) listener(version!); return; }
    if (event === 'kitchen.changed') { for (const listener of kitchenListeners) listener(version!); return; }
    if (event === 'day.changed') { for (const listener of dayListeners) listener(version!); return; }
    const p = pending.get(id); pending.delete(id);
    if (error) p?.reject(new AppError(error.code, error.status, error.message, Boolean(error.retryable), error.retryAfterSeconds, error.fieldErrors));
    else p?.resolve(result);
  });
  function request<T>(message: Request): Promise<T> {
    if (stopped || (closing && message.type !== 'close')) return Promise.reject(new AppError('DATABASE_UNAVAILABLE', 503, 'The local database is unavailable.', true));
    if (pending.size >= 64 && message.type !== 'close') return Promise.reject(new AppError('DATABASE_BUSY', 503, 'The service is busy. Retry shortly.', true));
    const id = ++sequence;
    return new Promise<T>((resolve, reject) => { pending.set(id, { resolve: resolve as (v: unknown) => void, reject }); worker.postMessage({ id, ...message }); });
  }
  return {
    paymentOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'paymentOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    paymentOutcome: (sessionToken, requestKey, context) => request({ type: 'paymentOutcome', sessionToken, requestKey, context }),
    invoicePayments: (sessionToken, invoiceId, context) => request({ type: 'invoicePayments', sessionToken, invoiceId, context }),
    paymentReview: (sessionToken, context) => request({ type: 'paymentReview', sessionToken, context }),
    correctionOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'correctionOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    correctionOutcome: (sessionToken, requestKey, context) => request({ type: 'correctionOutcome', sessionToken, requestKey, context }),
    invoiceCorrections: (sessionToken, invoiceId, context) => request({ type: 'invoiceCorrections', sessionToken, invoiceId, context }),
    creditPreview: (sessionToken, csrfToken, input, context) => request({ type: 'creditPreview', sessionToken, csrfToken, input, context }),
    billingPreview: (sessionToken, csrfToken, input, context) => request({ type: 'billingPreview', sessionToken, csrfToken, input, context }),
    billingOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'billingOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    billingOutcome: (sessionToken, requestKey, context) => request({ type: 'billingOutcome', sessionToken, requestKey, context }),
    invoices: (sessionToken, filter, context) => request({ type: 'invoices', sessionToken, filter, context }),
    invoice: (sessionToken, invoiceId, context) => request({ type: 'invoice', sessionToken, invoiceId, context }),
    backups: (sessionToken, before, context) => request({ type: 'backups', sessionToken, before, context }),
    backupOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'backupOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    backupTick: () => request({ type: 'backupTick' }),
    backupExternalWork: probe => request({ type: 'backupExternalWork', probe }),
    finishBackupExternal: result => request({ type: 'finishBackupExternal', result }),
    kitchen: (sessionToken, before, jobsBefore, context) => request({ type: 'kitchen', sessionToken, before, jobsBefore, context }),
    kitchenOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'kitchenOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    kitchenOutcome: (sessionToken, requestKey, context) => request({ type: 'kitchenOutcome', sessionToken, requestKey, context }),
    claimPrint: () => request({ type: 'claimPrint' }),
    finishPrint: (jobId, attemptId, result) => request({ type: 'finishPrint', jobId, attemptId, adapterResult: result }),
    onKitchenChanged: listener => { kitchenListeners.add(listener); return () => { kitchenListeners.delete(listener); }; },
    onOrdersChanged: listener => { orderListeners.add(listener); return () => { orderListeners.delete(listener); }; },
    orderOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'orderOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    orderDetail: (sessionToken, orderId, before, context) => request({ type: 'orderDetail', sessionToken, orderId, before, context }),
    orders: (sessionToken, filter, before, context) => request({ type: 'orders', sessionToken, filter, before, context }),
    orderOutcome: (sessionToken, requestKey, context) => request({ type: 'orderOutcome', sessionToken, requestKey, context }),
    onTablesChanged: listener => { tableListeners.add(listener); return () => { tableListeners.delete(listener); }; },
    sessionOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'sessionOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    sessionDetail: (sessionToken, sessionId, before, context) => request({ type: 'sessionDetail', sessionToken, sessionId, before, context }),
    sessionHistory: (sessionToken, before, context) => request({ type: 'sessionHistory', sessionToken, before, context }),
    tableGrid: (sessionToken, context) => request({ type: 'tableGrid', sessionToken, context }),
    businessDay: (sessionToken, context) => request({ type: 'businessDay', sessionToken, context }),
    dayCloseOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'dayCloseOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    dayCloseOutcome: (sessionToken, requestKey, context) => request({ type: 'dayCloseOutcome', sessionToken, requestKey, context }),
    closePreview: (sessionToken, csrfToken, input, context) => request({ type: 'closePreview', sessionToken, csrfToken, input, context }),
    cash: (sessionToken, context) => request({ type: 'cash', sessionToken, context }),
    closes: (sessionToken, beforeOrdinal, context) => request({ type: 'closes', sessionToken, beforeOrdinal, context }),
    closeRecord: (sessionToken, closeId, context) => request({ type: 'closeRecord', sessionToken, closeId, context }),
    onDayChanged: listener => { dayListeners.add(listener); return () => { dayListeners.delete(listener); }; },
    openBusinessDay: (sessionToken, csrfToken, requestKey, input, context) => request({ type: 'openBusinessDay', sessionToken, csrfToken, requestKey, input, context }),
    health: () => request<SystemHealth>({ type: 'health' }),
    catalogue: (sessionToken, context) => request({ type: 'catalogue', sessionToken, context }),
    catalogueOperation: (sessionToken, csrfToken, requestKey, operation, input, context) => request({ type: 'catalogueOperation', sessionToken, csrfToken, requestKey, operation, input, context }),
    catalogueHistory: (sessionToken, beforeVersion, context) => request({ type: 'catalogueHistory', sessionToken, beforeVersion, context }),
    setupStatus: () => request<SetupStatus>({ type: 'setupStatus' }),
    bootstrapOwner: (input, context) => request({ type: 'bootstrapOwner', input, context }),
    login: (input, context) => request({ type: 'login', input, context }),
    session: (sessionToken, context, allowLocked = true, rotateCsrf = true, touch = true) => request({ type: 'session', sessionToken, context, allowLocked, rotateCsrf, touch }),
    logout: (sessionToken, csrfToken, context) => request({ type: 'logout', sessionToken, csrfToken, context }),
    lock: (sessionToken, csrfToken, context) => request({ type: 'lock', sessionToken, csrfToken, context }),
    unlock: (sessionToken, csrfToken, credential, context) => request({ type: 'unlock', sessionToken, csrfToken, credential, context }),
    listStaff: (sessionToken, context) => request({ type: 'listStaff', sessionToken, context }),
    createStaff: (sessionToken, csrfToken, input, context) => request({ type: 'createStaff', sessionToken, csrfToken, input, context }),
    setStaffActive: (sessionToken, csrfToken, staffId, active, reason, context) => request({ type: 'setStaffActive', sessionToken, csrfToken, staffId, active, reason, context }),
    resetStaffCredential: (sessionToken, csrfToken, staffId, credential, context) => request({ type: 'resetStaffCredential', sessionToken, csrfToken, staffId, credential, context }),
    unlockStaff: (sessionToken, csrfToken, staffId, reason, context) => request({ type: 'unlockStaff', sessionToken, csrfToken, staffId, reason, context }),
    revokeStaffSessions: (sessionToken, csrfToken, staffId, reason, context) => request({ type: 'revokeStaffSessions', sessionToken, csrfToken, staffId, reason, context }),
    grantApproval: (sessionToken, csrfToken, approverLoginId, approverCredential, binding, context) => request({ type: 'grantApproval', sessionToken, csrfToken, approverLoginId, approverCredential, binding, context }),
    settings: (sessionToken, context) => request({ type: 'settings', sessionToken, context }),
    settingsHistory: (sessionToken, beforeVersion, context) => request({ type: 'settingsHistory', sessionToken, beforeVersion, context }),
    settingsRevision: (sessionToken, id, context) => request({ type: 'settingsRevision', sessionToken, revisionId: id, context }),
    saveSettings: (sessionToken, csrfToken, requestKey, input, context) => request({ type: 'saveSettings', sessionToken, csrfToken, requestKey, input, context }),
    close: async () => { if (closing || stopped) return; closing = true; await request({ type: 'close' }); },
  };
}
