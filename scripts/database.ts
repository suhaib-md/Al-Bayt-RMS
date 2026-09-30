import { readConfig } from '../src/server/config.js';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { seedDevelopment } from '../src/server/db/seed.js';
import { acquireOwnership } from '../src/server/db/ownership.js';

const action = process.argv[2];
if (action !== 'migrate' && action !== 'seed') throw new Error('Expected migrate or seed.');
const config = readConfig();
if (action === 'seed' && !['development', 'training'].includes(config.environment)) throw new Error('Seeding requires development or training mode.');
if (config.environment === 'production' && !config.maintenance) throw new Error('Production migrations require RMS_MAINTENANCE=true and a stopped service.');
const release = acquireOwnership(config.databasePath);
const db = (() => { try { return openDatabase(config.databasePath); } catch (error) { release(); throw error; } })();
try {
  migrate(db, config.environment);
  if (action === 'seed') seedDevelopment(db);
  console.info(`${action} completed (${config.environment}).`);
} finally { db.close(); release(); }
