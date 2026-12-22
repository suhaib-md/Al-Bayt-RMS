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
const backupFixture = process.argv.includes('--backup');
const dayCloseFixture = process.argv.includes('--day-close');
const correctionsFixture = process.argv.includes('--corrections') || dayCloseFixture;
const paymentsFixture = process.argv.includes('--payments') || correctionsFixture;
const billsFixture = process.argv.includes('--bills') || paymentsFixture;
const kitchenFixture = process.argv.includes('--kitchen') || backupFixture || billsFixture;
const ordersFixture = process.argv.includes('--orders') || kitchenFixture;
const orderEvidence = {};
process.env.RMS_PORT = dayCloseFixture ? '14322' : correctionsFixture ? '14321' : paymentsFixture ? '14320' : billsFixture ? '14319' : backupFixture ? '14318' : kitchenFixture ? '14317' : ordersFixture ? '14316' : sessionsFixture ? '14315' : tablesFixture ? '14314' : businessDayFixture ? '14313' : catalogueFixture ? '14312' : '14311';
process.env.RMS_DATABASE_PATH = join(directory, 'training.sqlite');
process.env.RMS_MAINTENANCE = 'false';
// The separate destination folder is deliberately absent at start so the suite can connect and disconnect it.
const backupEvidence = backupFixture ? { backupPath: directory + '-backups', externalPath: directory + '-separate', isolatedPath: join(directory + '-isolated', 'training.sqlite') } : {};
// The day-close suite makes this folder unusable for one close, to show a failed backup and its repair.
if (dayCloseFixture) { backupEvidence.backupPath = directory + '-backups'; process.env.RMS_BACKUP_PATH = backupEvidence.backupPath; }
if (backupFixture) { process.env.RMS_BACKUP_PATH = backupEvidence.backupPath; process.env.RMS_BACKUP_EXTERNAL_PATH = backupEvidence.externalPath; }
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
  if (catalogueFixture || businessDayFixture || sessionsFixture || ordersFixture) {
    const { emptySettings } = await import('../dist/server/src/shared/settings-contracts.js');
    const { saveSettings } = await import('../dist/server/src/server/settings.js');
    const settings = emptySettings(); settings.limits.availabilityWriter = 'owner';
    if (businessDayFixture) { settings.limits.businessDayOpener = 'operator'; settings.day.openingDateWindowDays = 3; settings.day.cutoffReminder = '04:00'; settings.day.openingFloatPaise = 200000; }
    if (sessionsFixture) { settings.limits.tableSessionWriter = 'operator'; settings.limits.tableReleaseException = 'owner'; settings.day.clearance = 'staff-confirmed'; settings.tables = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, label: `TEST ${id.toUpperCase()}`, capacity: 4, zone: 'TEST Dining', active: true })); }
    if (ordersFixture) { settings.limits.orderWriter = 'operator'; settings.limits.unsentCancellationApproval = 'owner'; settings.limits.tableSessionWriter = 'operator'; settings.orders = { maxLineQuantity: 3 }; settings.tables = ['a','b'].map(id => ({ id, label: `TEST ${id.toUpperCase()}`, capacity: 4, zone: 'TEST Dining', active: true })); }
    if(kitchenFixture)settings.printing={counter:'TEST counter simulator',kitchen:'TEST kitchen simulator',mode:'simulated',kotCopies:1,billCopies:1,paperColumns:32,simulatedOutcome:'uncertain'};
    settings.financial = { ...settings.financial, status: 'test', registration: 'unregistered', priceBasis: 'exclusive', rounding: 'nearest-paise', roundingTie: 'half-up', profiles: [{ id: 'test-zero', label: 'TEST explicit zero', components: [{ label: 'TEST zero', rateBps: 0 }] }] };
    // Bills: a registered TEST 5% profile (2.5% + 2.5%), TEST identity and numbering, and operator discount limits of 50.00 or 10%. None of it is client configuration.
    if (billsFixture) { settings.financial = { ...settings.financial, registration: 'registered', registrationNumber: 'TEST-REG-0001', profiles: [...settings.financial.profiles, { id: 'test-gst5', label: 'TEST GST 5%', components: [{ label: 'TEST CGST', rateBps: 250 }, { label: 'TEST SGST', rateBps: 250 }] }] }; settings.identity = { name: 'TEST Al Bayt Kitchen', address: 'TEST 1 Market Road, Kochi', phone: '+910000000000', email: null, receiptText: 'TEST Thank you for dining with us', halalText: null }; settings.limits.operatorDiscountPaise = 5000; settings.limits.operatorDiscountBps = 1000; settings.invoicing = { prefix: 'TEST', firstNumber: 1, yearStartMonth: 4 }; settings.printing.simulatedOutcome = 'accepted'; if (paymentsFixture) settings.printing.cashDrawer = 'simulated'; if (correctionsFixture) settings.invoicing.creditPrefix = 'TCN';
      // Day close: open work may be handed over with the owner's approval, differences up to 20.00 pass, and cash movements above 500.00 need the owner.
      if (dayCloseFixture) { settings.day.carryForward = 'approved-exceptions'; settings.day.varianceLimitPaise = 2000; settings.day.cashMovementApprovalPaise = 50000; } }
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
    if (ordersFixture) {
      const { sampleCatalogue } = await import('../dist/server/src/shared/catalogue-contracts.js');
      const { emptyOrderMeta } = await import('../dist/server/src/shared/order-contracts.js');
      const { importCatalogue } = await import('../dist/server/src/server/catalogue.js');
      const { readBusinessDay, openBusinessDay } = await import('../dist/server/src/server/business-day.js');
      const { mutateSession } = await import('../dist/server/src/server/table-sessions.js');
      const { mutateOrder, readOrder, recordOrderDependenciesInTransaction } = await import('../dist/server/src/server/orders.js');
      const { transaction } = await import('../dist/server/src/server/db/database.js');
      const menu = sampleCatalogue(); menu.items.forEach(item => { item.variants.forEach(v => { v.taxProfileId = 'test-zero'; }); item.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-zero'; })); }); menu.charges.forEach(c => { c.taxProfileId = 'test-zero'; });
      if (billsFixture) { menu.items.filter(item => item.id === 'test-biryani').forEach(item => { item.variants.forEach(v => { v.taxProfileId = 'test-gst5'; }); item.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-gst5'; })); }); menu.charges.forEach(c => { c.taxProfileId = 'test-gst5'; }); }
      menu.charges.push({ id: 'test-once', name: 'TEST Once per order', scope: 'order', itemIds: [], pricePaise: 29, taxProfileId: 'test-zero', active: true });
      for (let i = 1; i <= 5; i++) menu.items.push({ id: `test-side-${i}`, sourceId: `test-source-side-${i}`, name: i === 1 ? 'TEST Unavailable side' : i === 2 ? 'TEST Long English Dish With A Descriptive Portion Name' : `TEST Side ${i}`, categoryId: 'test-mains', description: null, dietary: null, active: true, sourceAvailable: i !== 1, variants: [{ id: `test-side-portion-${i}`, name: 'Regular', pricePaise: i === 3 ? 0 : 29, taxProfileId: 'test-zero', active: true }], groups: [] });
      const reason = 'TEST order browser catalogue'; const grant = grantApproval(db, config, owner, owner.staff.loginId, ownerCredential, { action: 'catalogue.import', entityId: 'catalogue', entityVersion: 1, reason }, context);
      importCatalogue(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { expectedVersion: 0, reason, catalogue: menu, approvalToken: grant.approvalToken }, context);
      const current = readBusinessDay(db, config, owner.sessionToken, context); const day = openBusinessDay(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), { tradingDate: current.serverLocalDate, openingFloatPaise: dayCloseFixture ? 100000 : 0, expectedVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, confirmed: true }, context);
      if (!dayCloseFixture) {
      mutateSession(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), 'seat', { payload: { dayId: day.id, expectedGridVersion: 0, expectedSettingsVersion: 1, expectedEffectiveSettingsVersion: 1, tableIds: ['a'], guests: 2, assignedStaffId: null, confirmed: true }, approvalToken: null }, context);
      const selection = { expectedVersion: 1, expectedSettingsVersion: 1, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 2, optionIds: ['test-mild'], chargeIds: [], note: 'TEST original note' };
      const input = hold => ({ dayId: day.id, expectedSettingsVersion: 1, expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection }], orderChargeIds: [], expectedCatalogueVersion: 1, hold, confirmed: true });
      const held = mutateOrder(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), 'create', { payload: input(true), approvalToken: null }, context); orderEvidence.heldOrderId = held.orderId;
      const guarded = mutateOrder(db, config, owner.sessionToken, owner.csrfToken, randomUUID(), 'create', { payload: input(false), approvalToken: null }, context); orderEvidence.guardedOrderId = guarded.orderId;
      const details = readOrder(db, config, owner.sessionToken, guarded.orderId, undefined, context);
      const command = { actorId: owner.staff.id, requestKey: randomUUID(), requestId: context.requestId, now: () => new Date().toISOString(), authorize: () => {} };
      transaction(db, () => recordOrderDependenciesInTransaction(db, config, guarded.orderId, 1, 0, { ...details.dependencies, evidence: 'simulation', lineFacts: [{ lineId: details.order.lines[0].id, sentQuantity: 1, allocatedQuantity: 1 }], unresolvedKitchen: 1, kots: ['TEST-KOT-REFERENCE'], invoices: [{ id: 'test-paid-invoice', number: 'TEST/PAID', balancePaise: 0 }], payments: ['TEST-PAYMENT-REFERENCE'] }, command));
      }
    }
  }
  logout(db, owner.sessionToken, fixtureContext('fixture-signout'));
} finally { db.close(); }
writeFileSync(resolve(`data/browser-checks/${dayCloseFixture ? 'day-close-' : correctionsFixture ? 'corrections-' : paymentsFixture ? 'payments-' : billsFixture ? 'bills-' : backupFixture ? 'backup-' : kitchenFixture ? 'kitchen-' : ordersFixture ? 'orders-' : sessionsFixture ? 'sessions-' : tablesFixture ? 'tables-' : businessDayFixture ? 'business-day-' : catalogueFixture ? 'catalogue-' : ''}credentials.json`), JSON.stringify({ ownerCredential, ...orderEvidence, ...backupEvidence }) + '\n', { mode: 0o600 });
await import('../dist/server/src/server/index.js');
