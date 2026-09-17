import { statfsSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { APP_VERSION, type SystemHealth } from '../shared/contracts.js';
import type { Config } from './config.js';
import { schemaVersion } from './db/database.js';

export function getHealth(db: DatabaseSync, config: Config): SystemHealth {
  const checks: SystemHealth['checks'] = {
    service: { state: 'healthy', detail: 'Local API is responding' },
    database: { state: 'unavailable', detail: 'Database check failed' },
    storage: { state: 'unknown', detail: 'Free space could not be checked' },
    printer: { state: 'not-configured', detail: 'Awaiting hardware selection and adapter' },
    backup: { state: 'not-configured', detail: 'Scheduler and recovery workflow not implemented' },
    sync: { state: 'not-configured', detail: 'Sanity mapping and credentials not configured' },
  };
  try {
    db.prepare('SELECT 1 FROM installation WHERE id = 1').get();
    checks.database = { state: 'healthy', detail: 'SQLite connected · foreign keys enabled' };
  } catch { /* Return explicit degraded health, without leaking paths. */ }
  try {
    const disk = statfsSync(dirname(config.databasePath));
    const free = disk.bavail * disk.bsize;
    checks.storage = { state: free >= 1024 ** 3 ? 'healthy' : 'unavailable', detail: `${(free / 1024 ** 3).toFixed(1)} GB available on data volume` };
  } catch { /* Unknown is different from healthy. */ }
  return { version: APP_VERSION, environment: config.environment, timestamp: new Date().toISOString(), schemaVersion, readyForTrading: false, checks };
}
