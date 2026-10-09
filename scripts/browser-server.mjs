import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
mkdirSync('data/browser-checks', { recursive: true });
const directory = mkdtempSync(resolve('data/browser-checks/run-'));
process.env.RMS_ENV = 'training';
const catalogueFixture = process.argv.includes('--catalogue');
const businessDayFixture = process.argv.includes('--business-day');
const tablesFixture = process.argv.includes('--tables');
process.env.RMS_PORT = tablesFixture ? '14314' : businessDayFixture ? '14313' : catalogueFixture ? '14312' : '14311';
process.env.RMS_DATABASE_PATH = join(directory, 'training.sqlite');
process.env.RMS_MAINTENANCE = 'false';
const [{ readConfig }, { openDatabase, migrate }, { bootstrapOwner, createStaff, logout, grantApproval }] = await Promise.all([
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
  if (catalogueFixture || businessDayFixture) {
    const { emptySettings } = await import('../dist/server/src/shared/settings-contracts.js');
    const { saveSettings } = await import('../dist/server/src/server/settings.js');
    const settings = emptySettings(); settings.limits.availabilityWriter = 'owner';
    if (businessDayFixture) { settings.limits.businessDayOpener = 'operator'; settings.day.openingDateWindowDays = 3; settings.day.cutoffReminder = '04:00'; settings.day.openingFloatPaise = 200000; }
    settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST explicit zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
    const context = fixtureContext('catalogue-settings'); const reason = 'TEST catalogue browser tax profile';
    const grant = grantApproval(db, config, owner, owner.staff.loginId, ownerCredential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason }, context);
    saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: 0, effectiveAt: null, settings, reason, approvalToken: grant.approvalToken }, context);
  }
  logout(db, owner.sessionToken, fixtureContext('fixture-signout'));
} finally { db.close(); }
writeFileSync(resolve(`data/browser-checks/${tablesFixture ? 'tables-' : businessDayFixture ? 'business-day-' : catalogueFixture ? 'catalogue-' : ''}credentials.json`), JSON.stringify({ ownerCredential }) + '\n', { mode: 0o600 });
await import('../dist/server/src/server/index.js');
