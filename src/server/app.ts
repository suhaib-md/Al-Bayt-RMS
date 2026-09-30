import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import { getHealth } from './health.js';
import { randomUUID } from 'node:crypto';
import { AppError, safeError } from './errors.js';
import type { SystemHealth } from '../shared/contracts.js';
import type { Diagnostic } from './diagnostics.js';

export function createApp(db: DatabaseSync | (() => Promise<SystemHealth>), config: Config, log: (entry: Diagnostic) => void = () => {}) {
  const app = express();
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
    const health = typeof db === 'function' ? await db() : getHealth(db, config);
    res.status(health.checks.database.state === 'healthy' ? 200 : 503).json(health);
  });
  app.use('/api', () => { throw new AppError('NOT_FOUND', 404, 'API route not implemented'); });
  const client = resolve('dist/client');
  if (existsSync(resolve(client, 'index.html'))) {
    app.use(express.static(client));
    app.get('/', (_req, res) => { res.sendFile(resolve(client, 'index.html')); });
  }
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const input = error as { type?: string };
    const safe = input?.type === 'entity.parse.failed' ? new AppError('INVALID_JSON', 400, 'Submit valid JSON.') : input?.type === 'entity.too.large' ? new AppError('PAYLOAD_TOO_LARGE', 413, 'The request is too large.') : safeError(error);
    res.locals.errorCode = safe.code;
    res.status(safe.status).json({ error: { code: safe.code, message: safe.message, retryable: safe.retryable }, meta: { requestId: res.locals.requestId } });
  });
  return app;
}
