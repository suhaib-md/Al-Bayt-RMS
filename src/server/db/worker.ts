import { parentPort, workerData } from 'node:worker_threads';
import { openDatabase, migrate, assertSchema } from './database.js';
import { getHealth } from '../health.js';
import { acquireOwnership } from './ownership.js';
import type { Config } from '../config.js';
import { retryBusy } from './commands.js';

const config = workerData as Config;
const release = acquireOwnership(config.databasePath);
const db = (() => { try { return openDatabase(config.databasePath); } catch (error) { release(); throw error; } })();
try {
  if (config.environment === 'production') assertSchema(db, config.environment);
  else migrate(db, config.environment);
} catch (error) { db.close(); release(); throw error; }
let queue = Promise.resolve();
parentPort!.on('message', ({ id, type }: { id: number; type: 'health' | 'close' }) => { queue = queue.then(async () => {
  try {
    if (type === 'close') {
      db.close(); release(); parentPort!.postMessage({ id, result: null }); parentPort!.close();
    } else if (type === 'health') {
      const result = await retryBusy(() => getHealth(db, config));
      parentPort!.postMessage({ id, result });
    } else throw new Error('Unsupported database operation');
  } catch { parentPort!.postMessage({ id, error: true }); }
}); });
