import { statfsSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { APP_VERSION, type SystemHealth } from '../shared/contracts.js';
import type { Config } from './config.js';
import { schemaVersion } from './db/database.js';
import { backupHealth } from './backup.js';

export function getHealth(db: DatabaseSync, config: Config, at: string = new Date().toISOString()): SystemHealth {
  const checks: SystemHealth['checks'] = {
    service: { state: 'healthy', detail: 'Local service is responding' },
    database: { state: 'unavailable', detail: 'Database check failed' },
    storage: { state: 'unknown', detail: 'Free space could not be checked' },
    printer: { state: 'not-configured', detail: 'Printer setup is pending' },
    backup: { state: 'not-configured', detail: 'Backup and recovery setup is pending' },
    sync: { state: 'not-configured', detail: 'Menu sync setup is pending' },
  };
  try {
    const installation = db.prepare('SELECT environment FROM installation WHERE id = 1').get();
    if (installation?.environment === config.environment && db.prepare('PRAGMA foreign_keys').get()?.foreign_keys === 1) {
      checks.database = { state: 'healthy', detail: 'Local data is available' };
    }
  } catch { /* Return explicit degraded health, without leaking paths. */ }
  try { checks.backup = backupHealth(db, config, at); }
  catch { checks.backup = { state: 'unknown', detail: 'Backup condition could not be checked' }; }
  try {
    const disk = statfsSync(dirname(config.databasePath));
    const sufficient = disk.bavail * disk.bsize >= 1024 ** 3;
    checks.storage = { state: sufficient ? 'healthy' : 'unavailable', detail: sufficient ? 'Storage check passed' : 'Storage needs attention' };
  } catch { /* Unknown is different from healthy. */ }
  return { version: APP_VERSION, environment: config.environment, timestamp: at, schemaVersion, readyForTrading: false, checks };
}
