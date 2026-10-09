import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
mkdirSync('data/browser-checks', { recursive: true });
const directory = mkdtempSync(resolve('data/browser-checks/run-'));
process.env.RMS_ENV = 'training';
const catalogueFixture = process.argv.includes('--catalogue');
const businessDayFixture = process.argv.includes('--business-day');
const tablesFixture = process.argv.includes('--tables');
const sessionsFixture = process.argv.includes('--sessions');
process.env.RMS_PORT = sessionsFixture ? '14315' : tablesFixture ? '14314' : businessDayFixture ? '14313' : catalogueFixture ? '14312' : '14311';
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
  if (catalogueFixture || businessDayFixture || sessionsFixture) {
    const { emptySettings } = await import('../dist/server/src/shared/settings-contracts.js');
    const { saveSettings } = await import('../dist/server/src/server/settings.js');
    const settings = emptySettings(); settings.limits.availabilityWriter = 'owner';
    if (businessDayFixture) { settings.limits.businessDayOpener = 'operator'; settings.day.openingDateWindowDays = 3; settings.day.cutoffReminder = '04:00'; settings.day.openingFloatPaise = 200000; }
    if (sessionsFixture) { settings.limits.tableSessionWriter = 'operator'; settings.limits.tableReleaseException = 'owner'; settings.day.clearance = 'staff-confirmed'; settings.tables = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, label: `TEST ${id.toUpperCase()}`, capacity: 4, zone: 'TEST Dining', active: true })); }
    settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST explicit zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
    const context = fixtureContext('catalogue-settings'); const reason = 'TEST catalogue browser tax profile';
    const grant = grantApproval(db, config, owner, owner.staff.loginId, ownerCredential, { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: 1, reason }, context);
    saveSettings(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: 0, effectiveAt: null, settings, reason, approvalToken: grant.approvalToken }, context);
    if (sessionsFixture) {
      const { readBusinessDay, openBusinessDay } = await import('../dist/server/src/server/business-day.js');
      const { readTableGrid } = await import('../dist/server/src/server/tables.js');
      const { mutateSession, linkSessionOrderInTransaction, recordSessionWorkInTransaction } = await import('../dist/server/src/server/table-sessions.js');
      const { transaction } = await import('../dist/server/src/server/db/database.js');
      const day = readBusinessDay(db, config, owner.sessionToken, context);
      openBusinessDay(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { tradingDate: day.serverLocalDate, openingFloatPaise: 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, context);
      for (const [tableId, orderId, unresolvedKitchen, balancePaise] of [['e', 'test-prepaid', 1, 0], ['f', 'test-due', 0, 29]]) {
        const grid = readTableGrid(db, config, owner.sessionToken, context);
        const saved = mutateSession(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), 'seat', { payload: { dayId: grid.dayId, expectedGridVersion: grid.gridVersion, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, tableIds: [tableId], guests: 2, assignedStaffId: null, confirmed: true }, approvalToken: null }, context);
        const command = { actorId: owner.staff.id, requestKey: randomUUID(), requestId: context.requestId, now: () => new Date().toISOString(), authorize: () => {} };
        transaction(db, () => { linkSessionOrderInTransaction(db, saved.sessionId, orderId, 1, command); recordSessionWorkInTransaction(db, config, { orderId, reference: `TEST ${orderId}`, unresolvedKitchen, unbilledQuantity: 0, pendingPayments: 0, refundPaise: 0, invoices: [{ id: `test-invoice-${tableId}`, number: `TEST/${tableId}`, balancePaise }], evidence: 'simulation' }, 0, command); });
      }
    }
  }
  logout(db, owner.sessionToken, fixtureContext('fixture-signout'));
} finally { db.close(); }
writeFileSync(resolve(`data/browser-checks/${sessionsFixture ? 'sessions-' : tablesFixture ? 'tables-' : businessDayFixture ? 'business-day-' : catalogueFixture ? 'catalogue-' : ''}credentials.json`), JSON.stringify({ ownerCredential }) + '\n', { mode: 0o600 });
await import('../dist/server/src/server/index.js');
