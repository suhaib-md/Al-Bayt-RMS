import express from 'express';
import helmet from 'helmet';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { ZodError } from 'zod';
import type { Config } from './config.js';
import { getHealth } from './health.js';
import { AppError, safeError } from './errors.js';
import type { SystemHealth } from '../shared/contracts.js';
import type { AuthResult, SessionView } from '../shared/auth-contracts.js';
import type { Diagnostic } from './diagnostics.js';
import type { AuthContext } from './auth.js';
import type { DatabaseExecutor } from './db/executor.js';

const sessionCookieName = 'rms_session';

function isExecutor(value: DatabaseSync | DatabaseExecutor): value is DatabaseExecutor {
  return 'setupStatus' in value;
}

function parseCookies(header: string | undefined) {
  return Object.fromEntries((header ?? '').split(';').flatMap(part => {
    const index = part.indexOf('=');
    if (index < 0) return [];
    try { return [[part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())]]; }
    catch { return []; }
  }));
}

function sessionToken(req: express.Request) { return parseCookies(req.headers.cookie)[sessionCookieName] ?? ''; }
function csrfToken(req: express.Request) { return String(req.headers['x-csrf-token'] ?? ''); }
function source(req: express.Request) { return req.socket.remoteAddress ?? 'local-unknown'; }
function sourceHash(req: express.Request) { return createHash('sha256').update(`rms-auth-source:${source(req)}`).digest('hex'); }
function authContext(req: express.Request): AuthContext { return { requestId: String(req.res?.locals.requestId ?? randomUUID()), sourceHash: sourceHash(req) }; }
function loopback(req: express.Request) { return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(source(req)); }
function allowedOrigins(config: Config) {
  const origins = new Set([`http://127.0.0.1:${config.port}`, `http://localhost:${config.port}`]);
  if (config.environment === 'development') origins.add('http://127.0.0.1:5173').add('http://localhost:5173');
  return origins;
}
function requireAllowedOrigin(req: express.Request, config: Config) {
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins(config).has(origin)) throw new AppError('ORIGIN_REJECTED', 403, 'Open the RMS from its configured local address.');
}
function requireTrustedRead(req: express.Request) {
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite && !['same-origin', 'none'].includes(String(fetchSite))) {
    throw new AppError('ORIGIN_REJECTED', 403, 'Open the RMS from its configured local address.');
  }
}
function cookie(value: string, req: express.Request, maxAgeSeconds: number) {
  return `${sessionCookieName}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${req.secure ? '; Secure' : ''}`;
}
function clearCookie(req: express.Request) { return cookie('', req, 0); }
function publicSession(result: AuthResult | SessionView): SessionView {
  const { sessionToken: _secret, ...view } = result as AuthResult;
  return view;
}

interface SourceLimit { failures: number; inFlight: number; windowStarted: number; blockedUntil: number }

export function createApp(db: DatabaseSync | DatabaseExecutor | (() => Promise<SystemHealth>), config: Config, log: (entry: Diagnostic) => void = () => {}) {
  const app = express();
  const sourceLimits = new Map<string, SourceLimit>();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-ID', res.locals.requestId);
    res.on('finish', () => log({ requestId: res.locals.requestId, method: req.method, status: res.statusCode, code: res.locals.errorCode ?? 'OK' }));
    next();
  });
  app.use(helmet({ strictTransportSecurity: false, contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', async (_req, res) => {
    const health = typeof db === 'function' ? await db() : isExecutor(db) ? await db.health() : getHealth(db, config);
    res.status(health.checks.database.state === 'healthy' ? 200 : 503).json(health);
  });

  if (typeof db !== 'function' && isExecutor(db)) {
    const success = (res: express.Response, data: unknown, status = 200) => res.status(status).json({ data, meta: { requestId: res.locals.requestId, serverTime: new Date().toISOString() } });
    const sourceKey = (req: express.Request) => sourceHash(req);
    const reserveSourceAttempt = (req: express.Request) => {
      const key = sourceKey(req); const timestamp = Date.now(); const current = sourceLimits.get(key);
      const entry = !current || (timestamp - current.windowStarted > 5 * 60_000 && current.inFlight === 0)
        ? { failures: 0, inFlight: 0, windowStarted: timestamp, blockedUntil: 0 }
        : current;
      if (entry && entry.blockedUntil > Date.now()) throw new AppError('RATE_LIMITED', 429, 'Too many credential attempts from this device. Wait before retrying.', false, Math.ceil((entry.blockedUntil - Date.now()) / 1000));
      if (entry.inFlight >= 2) throw new AppError('RATE_LIMITED', 429, 'Another credential check is already in progress. Retry shortly.', true, 1);
      entry.inFlight += 1;
      sourceLimits.set(key, entry);
    };
    const finishSourceAttempt = (req: express.Request, failed: boolean) => {
      const key = sourceKey(req); const timestamp = Date.now(); const entry = sourceLimits.get(key);
      if (!entry) return;
      entry.inFlight = Math.max(0, entry.inFlight - 1);
      if (failed) {
        entry.failures += 1;
        if (entry.failures >= 20) entry.blockedUntil = timestamp + 5 * 60_000;
      }
      sourceLimits.set(key, entry);
    };

    app.get('/api/v1/setup/status', async (_req, res) => success(res, await db.setupStatus()));
    app.post('/api/v1/setup/owner', async (req, res) => {
      requireAllowedOrigin(req, config);
      if (!loopback(req)) throw new AppError('SETUP_LOCAL_ONLY', 403, 'Initial owner setup is available only on the RMS computer.');
      const result = await db.bootstrapOwner(req.body, authContext(req));
      res.setHeader('Set-Cookie', cookie(result.sessionToken, req, config.auth.sessionHours * 3600));
      return success(res, publicSession(result), 201);
    });
    app.post('/api/v1/auth/login', async (req, res) => {
      requireAllowedOrigin(req, config); reserveSourceAttempt(req);
      let failed = false;
      try {
        const result = await db.login(req.body, authContext(req));
        res.setHeader('Set-Cookie', cookie(result.sessionToken, req, config.auth.sessionHours * 3600));
        return success(res, publicSession(result));
      } catch (error) {
        failed = error instanceof AppError && ['AUTH_FAILED','ACCOUNT_LOCKED'].includes(error.code);
        throw error;
      } finally {
        finishSourceAttempt(req, failed);
      }
    });
    app.get('/api/v1/auth/me', async (req, res) => {
      requireTrustedRead(req);
      const token = sessionToken(req);
      if (!token) throw new AppError('AUTH_REQUIRED', 401, 'Sign in to continue.');
      return success(res, await db.session(token, authContext(req), true));
    });
    app.post('/api/v1/auth/logout', async (req, res) => {
      requireAllowedOrigin(req, config);
      await db.logout(sessionToken(req), csrfToken(req), authContext(req));
      res.setHeader('Set-Cookie', clearCookie(req));
      return success(res, { signedOut: true });
    });
    app.post('/api/v1/auth/lock', async (req, res) => {
      requireAllowedOrigin(req, config);
      await db.lock(sessionToken(req), csrfToken(req), authContext(req));
      return success(res, { locked: true });
    });
    app.post('/api/v1/auth/unlock', async (req, res) => {
      requireAllowedOrigin(req, config); reserveSourceAttempt(req);
      let failed = false;
      try {
        return success(res, await db.unlock(sessionToken(req), csrfToken(req), req.body?.credential, authContext(req)));
      } catch (error) {
        failed = error instanceof AppError && ['AUTH_FAILED','ACCOUNT_LOCKED'].includes(error.code);
        throw error;
      } finally {
        finishSourceAttempt(req, failed);
      }
    });

    app.get('/api/v1/staff', async (req, res) => {
      requireTrustedRead(req);
      return success(res, await db.listStaff(sessionToken(req), authContext(req)));
    });
    app.post('/api/v1/staff', async (req, res) => {
      requireAllowedOrigin(req, config);
      return success(res, await db.createStaff(sessionToken(req), csrfToken(req), req.body, authContext(req)), 201);
    });
    app.post('/api/v1/staff/:id/status', async (req, res) => {
      requireAllowedOrigin(req, config);
      if (typeof req.body?.active !== 'boolean') throw new AppError('INVALID_PAYLOAD', 422, 'Check the submitted fields.');
      await db.setStaffActive(sessionToken(req), csrfToken(req), req.params.id, req.body.active, req.body?.reason, authContext(req));
      return success(res, { updated: true });
    });
    app.post('/api/v1/staff/:id/reset-credential', async (req, res) => {
      requireAllowedOrigin(req, config);
      await db.resetStaffCredential(sessionToken(req), csrfToken(req), req.params.id, req.body?.credential, authContext(req));
      return success(res, { reset: true });
    });
    app.post('/api/v1/staff/:id/unlock', async (req, res) => {
      requireAllowedOrigin(req, config);
      await db.unlockStaff(sessionToken(req), csrfToken(req), req.params.id, req.body?.reason, authContext(req));
      return success(res, { unlocked: true });
    });
    app.post('/api/v1/staff/:id/revoke-sessions', async (req, res) => {
      requireAllowedOrigin(req, config);
      await db.revokeStaffSessions(sessionToken(req), csrfToken(req), req.params.id, req.body?.reason, authContext(req));
      return success(res, { revoked: true });
    });
    app.post('/api/v1/approvals', async (req, res) => {
      requireAllowedOrigin(req, config); reserveSourceAttempt(req);
      let failed = false;
      try {
        return success(res, await db.grantApproval(sessionToken(req), csrfToken(req), req.body?.approverLoginId, req.body?.approverCredential, req.body?.binding, authContext(req)), 201);
      } catch (error) {
        failed = error instanceof AppError && ['APPROVAL_AUTH_FAILED','ACCOUNT_LOCKED'].includes(error.code);
        throw error;
      } finally {
        finishSourceAttempt(req, failed);
      }
    });
    app.get('/api/v1/settings', async (req, res) => {
      requireTrustedRead(req);
      return success(res, await db.settings(sessionToken(req), authContext(req)));
    });
    app.get('/api/v1/business-day', async (req, res) => {
      requireTrustedRead(req); return success(res, await db.businessDay(sessionToken(req), authContext(req)));
    });
    app.get('/api/v1/business-day/cash', async (req, res) => { requireTrustedRead(req); return success(res, await db.cash(sessionToken(req), authContext(req))); });
    app.post('/api/v1/business-day/close-preview', async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.closePreview(sessionToken(req), csrfToken(req), req.body, authContext(req))); });
    for (const operation of ['cash-movement', 'correct-cash-movement', 'close']) app.post(`/api/v1/business-day/${operation}`, async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.dayCloseOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), 201); });
    app.get('/api/v1/business-day/operations/:key', async (req, res) => { requireTrustedRead(req); return success(res, await db.dayCloseOutcome(sessionToken(req), String(req.params.key), authContext(req))); });
    app.get('/api/v1/tables', async (req, res) => {
      requireTrustedRead(req); return success(res, await db.tableGrid(sessionToken(req), authContext(req)));
    });
    const tableCursor = (value: unknown) => { if (value === undefined) return undefined; if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) throw new AppError('INVALID_REQUEST', 422, 'Use a valid history cursor.'); return Number(value); };
    app.get('/api/v1/business-day/closes', async (req, res) => { requireTrustedRead(req); return success(res, await db.closes(sessionToken(req), tableCursor(req.query.beforeOrdinal), authContext(req))); });
    app.get('/api/v1/business-day/closes/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.closeRecord(sessionToken(req), String(req.params.id), authContext(req))); });
    app.get('/api/v1/orders', async (req, res) => { requireTrustedRead(req); if (req.query.filter !== undefined && typeof req.query.filter !== 'string') throw new AppError('INVALID_REQUEST', 422, 'Choose a valid order filter.'); return success(res, await db.orders(sessionToken(req), String(req.query.filter ?? 'active'), tableCursor(req.query.beforeOrdinal), authContext(req))); });
    for (const operation of ['cash', 'upi', 'confirm', 'reject', 'reverse', 'report-difference', 'investigate', 'resolve', 'open-drawer']) app.post(`/api/v1/payments/${operation}`, async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.paymentOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), 201); });
    app.get('/api/v1/payments/operations/:key', async (req, res) => { requireTrustedRead(req); return success(res, await db.paymentOutcome(sessionToken(req), String(req.params.key), authContext(req))); });
    app.get('/api/v1/payments/invoice/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.invoicePayments(sessionToken(req), String(req.params.id), authContext(req))); });
    app.post('/api/v1/corrections/credit-preview', async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.creditPreview(sessionToken(req), csrfToken(req), req.body, authContext(req))); });
    for (const operation of ['credit', 'request-refund', 'approve-refund', 'start-refund', 'complete-refund', 'fail-refund', 'withdraw-refund']) app.post(`/api/v1/corrections/${operation}`, async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.correctionOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), 201); });
    app.get('/api/v1/corrections/operations/:key', async (req, res) => { requireTrustedRead(req); return success(res, await db.correctionOutcome(sessionToken(req), String(req.params.key), authContext(req))); });
    app.get('/api/v1/corrections/invoice/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.invoiceCorrections(sessionToken(req), String(req.params.id), authContext(req))); });
    app.get('/api/v1/payments/review', async (req, res) => { requireTrustedRead(req); return success(res, await db.paymentReview(sessionToken(req), authContext(req))); });
    app.post('/api/v1/billing/preview', async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.billingPreview(sessionToken(req), csrfToken(req), req.body, authContext(req))); });
    for (const operation of ['issue', 'print-draft', 'duplicate']) app.post(`/api/v1/billing/${operation}`, async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.billingOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), 201); });
    app.get('/api/v1/billing/operations/:key', async (req, res) => { requireTrustedRead(req); return success(res, await db.billingOutcome(sessionToken(req), String(req.params.key), authContext(req))); });
    app.get('/api/v1/billing/invoices', async (req, res) => { requireTrustedRead(req); const text = (value: unknown) => { if (value !== undefined && typeof value !== 'string') throw new AppError('INVALID_REQUEST', 422, 'Use a valid invoice filter.'); return typeof value === 'string' && value.trim() ? value : null; }; return success(res, await db.invoices(sessionToken(req), { before: tableCursor(req.query.beforeOrdinal), query: text(req.query.q), tradingDate: text(req.query.tradingDate), status: text(req.query.status) ?? 'all' }, authContext(req))); });
    app.get('/api/v1/billing/invoices/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.invoice(sessionToken(req), String(req.params.id), authContext(req))); });
    app.get('/api/v1/backups', async (req, res) => { requireTrustedRead(req); return success(res, await db.backups(sessionToken(req), tableCursor(req.query.beforeOrdinal), authContext(req))); });
    app.post('/api/v1/backups', async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.backupOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), 'create', req.body, authContext(req)), 201); });
    app.get('/api/v1/kitchen', async (req,res)=>{requireTrustedRead(req);return success(res,await db.kitchen(sessionToken(req),tableCursor(req.query.beforeOrdinal),tableCursor(req.query.jobsBeforeOrdinal),authContext(req)));});
    app.get('/api/v1/kitchen/operations/:key',async(req,res)=>{requireTrustedRead(req);return success(res,await db.kitchenOutcome(sessionToken(req),String(req.params.key),authContext(req)));});
    for(const operation of ['dispatch','amend-preview','amend','acknowledge','reprint','resolve','test-print']) app.post(`/api/v1/kitchen/${operation}`,async(req,res)=>{requireAllowedOrigin(req,config);return success(res,await db.kitchenOperation(sessionToken(req),csrfToken(req),String(req.headers['idempotency-key'] ?? ''),operation,req.body,authContext(req)),operation==='amend-preview'?200:201);});
    app.get('/api/v1/orders/operations/:key', async (req, res) => { requireTrustedRead(req); return success(res, await db.orderOutcome(sessionToken(req), String(req.params.key), authContext(req))); });
    app.get('/api/v1/orders/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.orderDetail(sessionToken(req), String(req.params.id), tableCursor(req.query.beforeVersion), authContext(req))); });
    for (const operation of ['create', 'save', 'hold', 'resume', 'cancel-lines', 'cancel', 'cancel-preview']) app.post(`/api/v1/orders/${operation}`, async (req, res) => { requireAllowedOrigin(req, config); return success(res, await db.orderOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), operation === 'cancel-preview' ? 200 : 201); });
    app.get('/api/v1/tables/sessions/history', async (req, res) => { requireTrustedRead(req); return success(res, await db.sessionHistory(sessionToken(req), tableCursor(req.query.beforeSeq), authContext(req))); });
    app.get('/api/v1/tables/sessions/:id', async (req, res) => { requireTrustedRead(req); return success(res, await db.sessionDetail(sessionToken(req), String(req.params.id), tableCursor(req.query.beforeVersion), authContext(req))); });
    for (const operation of ['seat', 'move', 'merge', 'release', 'bill-request', 'preview']) app.post(`/api/v1/tables/sessions/${operation}`, async (req, res) => {
      requireAllowedOrigin(req, config); return success(res, await db.sessionOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), operation === 'preview' ? 200 : 201);
    });
    app.post('/api/v1/business-day/open', async (req, res) => {
      requireAllowedOrigin(req, config);
      return success(res, await db.openBusinessDay(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), req.body, authContext(req)), 201);
    });
    app.get('/api/v1/catalogue', async (req, res) => {
      requireTrustedRead(req); return success(res, await db.catalogue(sessionToken(req), authContext(req)));
    });
    app.get('/api/v1/catalogue/history', async (req, res) => {
      requireTrustedRead(req); const before = req.query.beforeVersion;
      if (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before)))) throw new AppError('INVALID_REQUEST', 422, 'Use a valid history cursor.');
      return success(res, await db.catalogueHistory(sessionToken(req), before === undefined ? undefined : Number(before), authContext(req)));
    });
    for (const operation of ['validate', 'import', 'availability', 'override', 'preview']) app.post(`/api/v1/catalogue/${operation}`, async (req, res) => {
      requireAllowedOrigin(req, config);
      return success(res, await db.catalogueOperation(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), operation, req.body, authContext(req)), ['validate', 'preview'].includes(operation) ? 200 : 201);
    });
    app.get('/api/v1/settings/history', async (req, res) => {
      requireTrustedRead(req);
      const before = req.query.beforeVersion;
      if (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before)))) throw new AppError('INVALID_REQUEST', 422, 'Use a valid history cursor.');
      return success(res, await db.settingsHistory(sessionToken(req), before === undefined ? undefined : Number(before), authContext(req)));
    });
    app.get('/api/v1/settings/revisions/:id', async (req, res) => {
      requireTrustedRead(req);
      return success(res, await db.settingsRevision(sessionToken(req), req.params.id, authContext(req)));
    });
    app.post('/api/v1/settings', async (req, res) => {
      requireAllowedOrigin(req, config);
      return success(res, await db.saveSettings(sessionToken(req), csrfToken(req), String(req.headers['idempotency-key'] ?? ''), req.body, authContext(req)), 201);
    });
  }

  app.use('/api', () => { throw new AppError('NOT_FOUND', 404, 'API route not implemented'); });
  const client = resolve('dist/client');
  if (existsSync(resolve(client, 'index.html'))) {
    app.use(express.static(client));
    app.get('/', (_req, res) => { res.sendFile(resolve(client, 'index.html')); });
  }
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const input = error as { type?: string };
    const safe = input?.type === 'entity.parse.failed' ? new AppError('INVALID_JSON', 400, 'Submit valid JSON.')
      : input?.type === 'entity.too.large' ? new AppError('PAYLOAD_TOO_LARGE', 413, 'The request is too large.')
      : error instanceof ZodError ? new AppError('INVALID_PAYLOAD', 422, 'Check the submitted fields.') : safeError(error);
    res.locals.errorCode = safe.code;
    if (safe.retryAfterSeconds) res.setHeader('Retry-After', String(safe.retryAfterSeconds));
    res.status(safe.status).json({ error: { code: safe.code, message: safe.message, retryable: safe.retryable, ...(safe.fieldErrors ? { fieldErrors: safe.fieldErrors } : {}) }, meta: { requestId: res.locals.requestId } });
  });
  return app;
}
