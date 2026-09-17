import { readConfig } from '../src/server/config.js';
import { openDatabase, migrate } from '../src/server/db/database.js';
import { seedDevelopment } from '../src/server/db/seed.js';

const action = process.argv[2];
if (action !== 'migrate' && action !== 'seed') throw new Error('Expected migrate or seed.');
const config = readConfig();
if (action === 'seed' && config.environment !== 'development') throw new Error('Seeding requires development mode.');
const db = openDatabase(config.databasePath);
try {
  migrate(db, config.environment);
  if (action === 'seed') seedDevelopment(db);
  console.info(`${action} completed (${config.environment}).`);
} finally { db.close(); }
