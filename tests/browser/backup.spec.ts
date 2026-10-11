import { test, expect, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { BackupView } from '../../src/shared/backup-contracts';
import type { OrderDetail, OrderResult } from '../../src/shared/order-contracts';
import type { KitchenResult, KitchenView } from '../../src/shared/kitchen-contracts';

const fixture = () => JSON.parse(readFileSync(resolve('data/browser-checks/backup-credentials.json'), 'utf8')) as { ownerCredential: string; backupPath: string; externalPath: string; isolatedPath: string };
const origin = 'http://127.0.0.1:14318';
async function signIn(page: Page, role = 'owner') {
  await page.goto('/'); if (role === 'owner') await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill('test.' + role); await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel(role === 'owner' ? 'Owner password' : 'Staff PIN', { exact: true }).fill(role === 'owner' ? fixture().ownerCredential : role === 'kitchen' ? '135790' : '246810');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
}
async function nav(page: Page, name: string) { const navigation = page.getByRole('navigation', { name: 'Main navigation' }); if (!await navigation.isVisible()) await page.getByRole('button', { name: 'Menu', exact: true }).click(); await navigation.getByRole('button', { name, exact: true }).click(); }
const panel = (page: Page) => page.getByRole('region', { name: 'Backup and recovery', exact: true });
const card = (page: Page, name: 'Local copy' | 'Separate copy') => panel(page).getByRole('article', { name, exact: true });
async function openBackups(page: Page) { await nav(page, 'Settings'); await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Backup', exact: true }).click(); await expect(panel(page)).toBeVisible(); }
async function view(page: Page): Promise<BackupView> { return (await (await page.request.get('/api/v1/backups')).json()).data; }
async function csrf(page: Page) { return (await (await page.request.get('/api/v1/auth/me')).json()).data.csrfToken as string; }
async function write(page: Page, path: string, payload: unknown) { return page.request.post(path, { headers: { 'X-CSRF-Token': await csrf(page), 'Idempotency-Key': crypto.randomUUID(), Origin: origin }, data: { payload, approvalToken: null } }); }
async function read(page: Page, id: string): Promise<OrderDetail> { return (await (await page.request.get('/api/v1/orders/' + id)).json()).data; }
async function create(page: Page, hold = false): Promise<OrderResult> {
  const menu = (await (await page.request.get('/api/v1/catalogue')).json()).data, day = (await (await page.request.get('/api/v1/business-day')).json()).data;
  const response = await write(page, '/api/v1/orders/create', { dayId: day.active.id, expectedSettingsVersion: menu.settingsVersion, expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: { customerName: null, phone: null, pickupMinutes: null, packing: 'none', packingNote: '', note: 'TEST M1 order' }, additions: [{ intentId: crypto.randomUUID(), selection: { expectedVersion: menu.version, expectedSettingsVersion: menu.settingsVersion, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 2, optionIds: ['test-mild'], chargeIds: [], note: 'TEST no onion' } }], orderChargeIds: [], expectedCatalogueVersion: menu.version, hold, confirmed: true });
  expect(response.status()).toBe(201); return (await response.json()).data;
}
async function dispatch(page: Page, id: string): Promise<KitchenResult> { const d = await read(page, id); const response = await write(page, '/api/v1/kitchen/dispatch', { orderId: d.order.id, expectedVersion: d.order.version, expectedSettingsVersion: d.settingsVersion, expectedSessionId: d.session?.id ?? null, expectedSessionVersion: d.session?.version ?? null, confirmed: true }); expect(response.status()).toBe(201); return (await response.json()).data; }
async function noOverflow(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
async function contrast(page: Page) {
  const bad = await page.locator('.backup-panel').evaluate(root => {
    const lum = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
    return [...root.querySelectorAll<HTMLElement>('p,h2,h3,strong,button,span')].filter(e => e.getClientRects().length && e.offsetHeight).flatMap(e => { let p: HTMLElement | null = e, bg = 'rgb(255,255,255)'; while (p) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; } p = p.parentElement; } const a = lum(getComputedStyle(e).color), b = lum(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5 ? [e.textContent] : []; });
  });
  expect(bad).toEqual([]);
}

for (const width of [1366, 1024, 768, 390, 683]) test(`Backup panel at ${width}px shows local and separate recovery times separately with focus, touch, contrast and no overflow`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await signIn(page); await openBackups(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(card(page, 'Local copy').getByText('Verified', { exact: true })).toBeVisible({ timeout: 20000 }); await expect(card(page, 'Local copy')).toContainText(/IST/); await expect(card(page, 'Local copy')).toContainText('on this computer');
  await expect(card(page, 'Separate copy').getByText('Disconnected', { exact: true })).toBeVisible({ timeout: 20000 }); await expect(card(page, 'Separate copy')).toContainText('No separate copy yet'); await expect(card(page, 'Separate copy')).toContainText(/1 copy waiting/);
  await expect(panel(page)).toContainText('Development proposal'); await expect(panel(page)).toContainText('A CSV export is not a backup.');
  const first = panel(page).getByRole('listitem').first(); await expect(first).toContainText('Local · Verified'); await expect(first).toContainText('Separate · Pending');
  await expect(panel(page)).not.toContainText(/[A-Za-z]:\\|\/data\/|browser-checks/);
  for (const button of await panel(page).getByRole('button').all()) { const box = await button.boundingBox(); if (box) expect(box.height).toBeGreaterThanOrEqual(44); }
  const reload = panel(page).getByRole('button', { name: 'Reload backups', exact: true }); await reload.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await expect(reload).toBeFocused(); expect(await reload.evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
  await noOverflow(page); await contrast(page); await page.screenshot({ path: info.outputPath(`backup-${width}.png`), fullPage: false });
  await page.getByRole('button', { name: 'Fill proposed values', exact: true }).scrollIntoViewIfNeeded(); await expect(page.getByRole('heading', { name: 'Backup policy', exact: true })).toBeVisible(); await noOverflow(page); await page.screenshot({ path: info.outputPath(`backup-policy-form-${width}.png`), fullPage: false });
});

test('a manual backup whose acknowledgement is lost retries the identical request and creates one verified copy', async ({ page }, info) => {
  await signIn(page); await openBackups(page); const before = (await view(page)).runs.filter(run => run.trigger === 'manual').length;
  const sent: { key: string | undefined; body: string | null }[] = [];
  await page.route('**/api/v1/backups', async route => { if (route.request().method() !== 'POST') return route.continue(); sent.push({ key: route.request().headers()['idempotency-key'], body: route.request().postData() }); if (sent.length === 1) { expect((await route.fetch()).status()).toBe(201); await route.abort(); } else await route.continue(); });
  await panel(page).getByRole('button', { name: 'Back up now', exact: true }).click();
  await expect(panel(page).getByText('Unconfirmed backup request · original request held', { exact: true })).toBeVisible(); await expect(panel(page).getByRole('alert')).toContainText('Backup request not confirmed');
  await expect(panel(page).getByRole('button', { name: 'Back up now', exact: true })).toBeDisabled(); await page.screenshot({ path: info.outputPath('backup-unconfirmed.png'), fullPage: false });
  await panel(page).getByRole('button', { name: 'Retry same backup request', exact: true }).click();
  await expect(panel(page).getByRole('status').filter({ hasText: /Backup \d{8}T\d{6}Z-[0-9a-f]{8} verified\./ })).toBeVisible(); await expect(panel(page).getByText('Unconfirmed backup request · original request held', { exact: true })).toHaveCount(0);
  expect(sent).toHaveLength(2); expect(sent[1]).toEqual(sent[0]);
  const after = await view(page); expect(after.runs.filter(run => run.trigger === 'manual')).toHaveLength(before + 1); expect(after.runs[0].local.state).toBe('verified');
  await expect(panel(page).getByRole('listitem').first()).toContainText('Manual'); await page.screenshot({ path: info.outputPath('backup-manual-verified.png'), fullPage: false });
});

test('reconnecting the separate destination verifies pending copies; when it is away again the alert and the older separate time stay truthful', async ({ page, browser }, info) => {
  const { externalPath } = fixture(), away = externalPath + '-unplugged';
  await signIn(page); await openBackups(page); await expect(card(page, 'Separate copy').getByText('Disconnected', { exact: true })).toBeVisible({ timeout: 20000 });
  mkdirSync(externalPath);
  await expect(card(page, 'Separate copy').getByText('Same drive', { exact: true })).toBeVisible({ timeout: 30000 }); await expect(card(page, 'Separate copy')).toContainText('Suitable for testing only'); await expect(card(page, 'Separate copy')).toContainText(/IST/);
  await expect(panel(page).getByRole('listitem').first()).toContainText('Separate · Verified'); const connected = await view(page); expect(connected.status.pendingExternal).toBe(0); expect(connected.status.externalCopyAt).toBe(connected.status.localCopyAt);
  expect(existsSync(join(externalPath, connected.runs[0].reference, 'manifest.json'))).toBe(true); await page.screenshot({ path: info.outputPath('backup-separate-verified.png'), fullPage: false });

  renameSync(externalPath, away);
  try {
    await panel(page).getByRole('button', { name: 'Back up now', exact: true }).click(); await expect(panel(page).getByRole('status').filter({ hasText: /verified\./ })).toBeVisible();
    await expect(card(page, 'Separate copy').getByText('Disconnected', { exact: true })).toBeVisible({ timeout: 30000 }); await expect(card(page, 'Separate copy')).toContainText(/1 copy waiting/);
    const apart = await view(page); expect(Date.parse(apart.status.localCopyAt!)).toBeGreaterThan(Date.parse(apart.status.externalCopyAt!)); expect(apart.status.externalCopyAt).toBe(connected.status.externalCopyAt);
    await page.screenshot({ path: info.outputPath('backup-separate-disconnected.png'), fullPage: false });
    await nav(page, 'Overview'); const alert = page.getByRole('alert').filter({ hasText: 'Backup needs attention' });
    await expect(alert).toContainText(/Separate destination disconnected; 1 copy pending/, { timeout: 40000 }); await page.screenshot({ path: info.outputPath('overview-backup-alert.png'), fullPage: false });
    // Staff without backup access see the same alert, with no control and no paths.
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } }), counter = await context.newPage();
    try { await signIn(counter, 'counter'); const notice = counter.getByRole('alert').filter({ hasText: 'Backup needs attention' }); await expect(notice).toContainText('Tell the owner', { timeout: 40000 }); await expect(notice.getByRole('button')).toHaveCount(0); expect((await counter.request.get('/api/v1/backups')).status()).toBe(403); expect((await counter.request.post('/api/v1/backups', { headers: { 'X-CSRF-Token': await csrf(counter), 'Idempotency-Key': crypto.randomUUID(), Origin: origin }, data: { confirmed: true } })).status()).toBe(403); await expect(counter.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0); }
    finally { await context.close(); }
    await alert.getByRole('button', { name: 'Review backups', exact: true }).click(); await expect(panel(page)).toBeVisible(); await expect(page.getByRole('heading', { name: 'Restaurant settings.' })).toBeVisible();
  } finally { renameSync(away, externalPath); }
  await expect(card(page, 'Separate copy').getByText('Same drive', { exact: true })).toBeVisible({ timeout: 30000 }); const back = await view(page); expect(back.status.pendingExternal).toBe(0); expect(back.status.externalCopyAt).toBe(back.status.localCopyAt);
});

test('the owner saves a backup policy with fresh approval; a partly filled policy is rejected with field guidance', async ({ page }, info) => {
  await signIn(page); await openBackups(page); await expect(panel(page)).toContainText('Development proposal');
  await page.getByLabel('Backup interval (minutes)', { exact: true }).fill('30'); await page.getByLabel('Reason for change').fill('TEST partial backup policy'); await page.getByLabel('Owner password to approve').fill(fixture().ownerCredential);
  await page.getByRole('button', { name: 'Save revision', exact: true }).click();
  await expect(page.getByLabel('Hourly copies kept', { exact: true })).toHaveAttribute('aria-invalid', 'true'); await expect(page.getByRole('alert').filter({ hasText: 'Hourly copies kept' })).toBeVisible(); await noOverflow(page);
  await page.getByRole('button', { name: 'Fill proposed values', exact: true }).click(); await page.getByLabel('Backup interval (minutes)', { exact: true }).fill('30'); await page.getByLabel('Hourly copies kept', { exact: true }).fill('48');
  await page.getByLabel('Reason for change').fill('TEST backup policy'); await page.getByLabel('Owner password to approve').fill(fixture().ownerCredential); await page.getByRole('button', { name: 'Save revision', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved revision \d+\./ })).toBeVisible();
  await expect(panel(page)).toContainText('Every 30 minutes while the service runs', { timeout: 15000 }); await expect(panel(page)).toContainText('last 48 hours, 30 days and 12 months'); await expect(panel(page)).toContainText('Owner policy saved in Settings.');
  expect((await view(page)).policy).toEqual({ intervalMinutes: 30, hourly: 48, daily: 30, monthly: 12, source: 'settings' });
  await page.getByRole('heading', { name: 'Backup policy', exact: true }).scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath('backup-policy.png'), fullPage: false });
});

test('loading, failed read and disconnected backup states are truthful and recoverable', async ({ page, context }, info) => {
  await signIn(page); let release!: () => void; const gate = new Promise<void>(r => { release = r; });
  await page.route('**/api/v1/backups', async route => { await gate; await route.abort(); });
  await nav(page, 'Settings'); await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Backup', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Loading backup status' })).toBeVisible(); await page.screenshot({ path: info.outputPath('backup-loading.png'), fullPage: false });
  release(); await expect(page.getByRole('button', { name: 'Retry backup status', exact: true })).toBeVisible(); await expect(page.getByRole('alert').filter({ hasText: 'The local service could not confirm this action. Reconnect and review.' })).toBeVisible(); await page.screenshot({ path: info.outputPath('backup-read-error.png'), fullPage: false });
  await page.unroute('**/api/v1/backups'); await page.getByRole('button', { name: 'Retry backup status', exact: true }).click(); await expect(panel(page)).toBeVisible();
  await context.setOffline(true); await expect(panel(page).getByText('Disconnected. Backup status may be outdated and a new backup cannot be confirmed.', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(panel(page).getByRole('button', { name: 'Back up now', exact: true })).toBeDisabled(); await page.screenshot({ path: info.outputPath('backup-service-disconnected.png'), fullPage: false });
  await context.setOffline(false); await expect(panel(page).getByRole('button', { name: 'Back up now', exact: true })).toBeEnabled({ timeout: 20000 });
});

test('M1 rehearsal: staff roles, menu, tables, saved and held orders, incremental tickets and a restorable verified backup use only the local service', async ({ page, browser }, info) => {
  const requests: string[] = []; page.on('request', request => requests.push(request.url()));
  await signIn(page);
  await nav(page, 'Staff access'); for (const name of ['TEST Owner', 'TEST Counter', 'TEST Kitchen']) await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await nav(page, 'Menu catalogue'); await expect(page.getByRole('heading', { name: 'Menu catalogue.' })).toBeVisible(); await expect(page.getByText('TEST Chicken Biryani', { exact: true }).first()).toBeVisible();
  await nav(page, 'Tables'); await expect(page.getByRole('heading', { name: 'Dining room.' })).toBeVisible(); await expect(page.getByText('TEST A', { exact: true }).first()).toBeVisible();

  const held = await create(page, true), order = await create(page), firstTicket = await dispatch(page, order.orderId);
  expect((await page.request.get('/api/v1/orders?filter=held')).status()).toBe(200); expect(((await (await page.request.get('/api/v1/orders?filter=held')).json()).data.orders as { id: string }[]).some(o => o.id === held.orderId)).toBe(true);
  const record = await read(page, order.orderId);
  await nav(page, 'POS'); await page.getByRole('button', { name: 'Saved orders', exact: true }).click(); await page.getByRole('dialog').getByRole('button', { name: new RegExp('^' + record.order.reference + ' ·') }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Choose TEST Chicken Biryani', exact: true }).click(); let modal = page.getByRole('dialog');
  await modal.getByLabel('Portion', { exact: true }).selectOption('test-full'); await modal.getByLabel('Mild · INR 0.00', { exact: true }).check(); await modal.getByLabel('Item quantity', { exact: true }).fill('1'); await modal.getByRole('button', { name: 'Review item price', exact: true }).click(); await modal.getByRole('button', { name: 'Add item', exact: true }).click();
  await page.getByLabel('Reason for order edits', { exact: true }).fill('TEST M1 addition'); await page.getByLabel('Reviewed · save without dispatch.', { exact: true }).check(); await page.getByRole('button', { name: 'Save order', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Send KOT', exact: true })).toBeEnabled(); await page.getByRole('button', { name: 'Send KOT', exact: true }).click(); modal = page.getByRole('dialog');
  await modal.getByLabel('I reviewed the unsent quantities.', { exact: true }).check(); await modal.getByRole('button', { name: 'Confirm dispatch', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  const kitchen: KitchenView = (await (await page.request.get('/api/v1/kitchen')).json()).data, batches = kitchen.tickets.filter(t => t.document.orderId === order.orderId);
  expect(batches).toHaveLength(2); expect(batches[0].document.items[0].quantity).toBe(1); expect(batches[1].document.items[0].quantity).toBe(2); expect(batches[1].document.reference).toBe(firstTicket.reference);

  // The kitchen account sees tickets but no order, money or backup data.
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } }), cook = await context.newPage();
  try { await signIn(cook, 'kitchen'); await nav(cook, 'Kitchen'); await expect(cook.getByRole('article', { name: firstTicket.reference! })).toBeVisible(); expect((await cook.request.get('/api/v1/orders')).status()).toBe(403); expect((await cook.request.get('/api/v1/backups')).status()).toBe(403); }
  finally { await context.close(); }

  await openBackups(page); await panel(page).getByRole('button', { name: 'Back up now', exact: true }).click(); await expect(panel(page).getByRole('status').filter({ hasText: /verified\./ })).toBeVisible();
  const backup = (await view(page)).runs[0]; expect(backup.trigger).toBe('manual'); expect(backup.local.state).toBe('verified'); await page.screenshot({ path: info.outputPath('m1-backup-verified.png'), fullPage: false });
  const offsite = requests.filter(url => !url.startsWith(origin + '/') && !url.startsWith('data:') && !url.startsWith('blob:')); expect(offsite).toEqual([]);

  // Recovery drill with the operator command: restore into an empty isolated location and compare record counts.
  const { backupPath, isolatedPath } = fixture(), orders = (await (await page.request.get('/api/v1/orders?filter=history')).json()).data.orders.length as number;
  const drill = spawnSync(process.execPath, ['dist/server/scripts/recovery.js', 'restore', join(backupPath, backup.reference)], { encoding: 'utf8', env: { ...process.env, RMS_ENV: 'training', RMS_DATABASE_PATH: isolatedPath } });
  expect(drill.status, drill.stderr).toBe(0); expect(drill.stdout).toContain('All record counts match the backup manifest.'); expect(drill.stdout).toMatch(new RegExp(`orders\\s+${orders}\\s+${orders}\\s+match`)); expect(drill.stdout).toMatch(/kitchen_documents\s+\d+\s+\d+\s+match/); expect(drill.stdout).toContain('not sent automatically');
  expect(existsSync(isolatedPath)).toBe(true);
  await info.attach('m1-recovery-drill.txt', { body: drill.stdout.replaceAll(/Restored .* into/g, 'Restored the backup into'), contentType: 'text/plain' });
});
