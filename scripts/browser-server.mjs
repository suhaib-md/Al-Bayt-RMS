import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
mkdirSync('data/browser-checks', { recursive: true });
const directory = mkdtempSync(resolve('data/browser-checks/run-'));
process.env.RMS_ENV = 'training';
process.env.RMS_PORT = '14311';
process.env.RMS_DATABASE_PATH = join(directory, 'training.sqlite');
process.env.RMS_MAINTENANCE = 'false';
const [{ readConfig }, { openDatabase, migrate }, { bootstrapOwner, createStaff, logout }] = await Promise.all([
  import('../dist/server/src/server/config.js'),
  import('../dist/server/src/server/db/database.js'),
  import('../dist/server/src/server/auth.js'),
]);
const config = readConfig(process.env);
const db = openDatabase(config.databasePath);
const ownerCredential = `TEST-${randomBytes(12).toString('base64url')}Aa1!`;
const fixtureContext = label => ({ requestId: `browser-${label}`, sourceHash: 'browser-training-fixture', id: randomUUID });
try {
  migrate(db, 'training');
  const owner = bootstrapOwner(db, config, { loginId: 'test.owner', displayName: 'TEST Owner', credential: ownerCredential, deviceLabel: 'TEST Browser Setup' }, fixtureContext('owner'));
  createStaff(db, owner, { loginId: 'test.counter', displayName: 'TEST Counter', role: 'operator', credentialKind: 'pin', credential: '246810' }, fixtureContext('counter'));
  createStaff(db, owner, { loginId: 'test.kitchen', displayName: 'TEST Kitchen', role: 'kitchen', credentialKind: 'pin', credential: '135790' }, fixtureContext('kitchen'));
  logout(db, owner.sessionToken, fixtureContext('fixture-signout'));
} finally { db.close(); }
writeFileSync(resolve('data/browser-checks/credentials.json'), JSON.stringify({ ownerCredential }) + '\n', { mode: 0o600 });
await import('../dist/server/src/server/index.js');
