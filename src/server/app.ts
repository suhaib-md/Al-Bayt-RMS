import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import { getHealth } from './health.js';

export function createApp(db: DatabaseSync, config: Config) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ strictTransportSecurity: false, contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  app.get('/api/health', (_req, res) => {
    const health = getHealth(db, config);
    res.status(health.checks.database.state === 'healthy' ? 200 : 503).json(health);
  });
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'API route not implemented' }); });
  const client = resolve('dist/client');
  if (existsSync(resolve(client, 'index.html'))) {
    app.use(express.static(client));
    app.get('/', (_req, res) => { res.sendFile(resolve(client, 'index.html')); });
  }
  return app;
}
