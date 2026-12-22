import { test, expect, type Page, type Locator } from '@playwright/test';
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OrderDetail, OrderResult } from '../../src/shared/order-contracts';
import type { BillingPreview, BillingResult } from '../../src/shared/billing-contracts';
import type { BusinessDayView } from '../../src/shared/business-day-contracts';
import type { CashView, ClosePreview } from '../../src/shared/day-close-contracts';

test.describe.configure({ mode: 'serial' });
const origin = 'http://127.0.0.1:14322';
const evidence = () => JSON.parse(readFileSync(resolve('data/browser-checks/day-close-credentials.json'), 'utf8')) as { ownerCredential: string; backupPath: string };
const credential = () => evidence().ownerCredential;
async function signIn(page: Page, role = 'owner') {
  await page.goto('/');
  if (role === 'owner') await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill('test.' + role); await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel(role === 'owner' ? 'Owner password' : 'Staff PIN', { exact: true }).fill(role === 'owner' ? credential() : role === 'kitchen' ? '135790' : '246810');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
}
async function nav(page: Page, name: string) { const navigation = page.getByRole('navigation', { name: 'Main navigation' }); if (!await navigation.isVisible()) await page.getByRole('button', { name: 'Menu', exact: true }).click(); await navigation.getByRole('button', { name, exact: true }).click(); }
async function csrf(page: Page) { return (await (await page.request.get('/api/v1/auth/me')).json()).data.csrfToken as string; }
async function create(page: Page, quantity = 2): Promise<OrderResult> {
  const menu = (await (await page.request.get('/api/v1/catalogue')).json()).data, day = (await (await page.request.get('/api/v1/business-day')).json()).data;
  const response = await page.request.post('/api/v1/orders/create', { headers: { 'X-CSRF-Token': await csrf(page), 'Idempotency-Key': crypto.randomUUID(), Origin: origin }, data: { payload: { dayId: day.active.id, expectedSettingsVersion: menu.settingsVersion, expectedSessionId: null, expectedSessionVersion: null, kind: 'takeaway', source: 'counter', sourceReference: null, meta: { customerName: 'TEST PRIVATE NAME', phone: '9999999999', pickupMinutes: null, packing: 'none', packingNote: '', note: '' }, additions: [{ intentId: crypto.randomUUID(), selection: { expectedVersion: menu.version, expectedSettingsVersion: menu.settingsVersion, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity, optionIds: ['test-mild', 'test-egg'], chargeIds: [], note: 'TEST no onion' } }], orderChargeIds: [], expectedCatalogueVersion: menu.version, hold: false, confirmed: true }, approvalToken: null } });
  expect(response.status()).toBe(201); return (await response.json()).data;
}
async function noOverflow(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
async function contrast(scope: Locator) {
  const bad = await scope.evaluate(root => {
    const lum = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
    return [...root.querySelectorAll<HTMLElement>('p,h2,h3,strong,button,.ab-badge,td,th,dt,dd,label,legend,pre')].filter(e => e.getClientRects().length && e.offsetHeight).flatMap(e => { let p: HTMLElement | null = e, bg = 'rgb(255,255,255)'; while (p) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; } p = p.parentElement; } const a = lum(getComputedStyle(e).color), b = lum(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5 ? [e.textContent] : []; });
  });
  expect(bad).toEqual([]);
}
async function targets(scope: Locator) { expect(await scope.evaluate(root => [...root.querySelectorAll<HTMLInputElement>('button,select,input')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < (e.type === 'checkbox' ? 24 : 44)).map(e => e.outerHTML.slice(0, 120)))).toEqual([]); }
async function post<T>(page: Page, path: string, data: unknown) { const response = await page.request.post('/api/v1/' + path, { headers: { 'X-CSRF-Token': await csrf(page), 'Idempotency-Key': crypto.randomUUID(), Origin: origin }, data }); expect(response.ok(), await response.text()).toBe(true); return (await response.json()).data as T; }
const get = async <T>(page: Page, path: string) => (await (await page.request.get('/api/v1/' + path)).json()).data as T;
const widths = [1366, 1024, 768, 683, 390];
const panel = (page: Page) => page.getByRole('region', { name: 'Business day', exact: true });
const closeDialog = (page: Page) => page.getByRole('dialog', { name: /^Close business day/ });
const drawer = (scope: Locator, name: string) => scope.getByLabel(name, { exact: true });
async function approve(scope: Locator) { await scope.getByLabel('Approving owner staff ID').fill('test.owner'); await scope.getByLabel('Approving owner password').fill(credential()); }
/** A sent TEST order with an issued invoice of INR 430.50: paid in cash, waiting on UPI, or unpaid. */
async function sale(page: Page, paid: 'cash' | 'upi' | 'unpaid') {
  const order = await create(page), saved = await get<OrderDetail>(page, 'orders/' + order.orderId); await post(page, 'kitchen/dispatch', { payload: { orderId: order.orderId, expectedVersion: saved.order.version, expectedSettingsVersion: saved.settingsVersion, expectedSessionId: null, expectedSessionVersion: null, confirmed: true }, approvalToken: null });
  const { version } = (await get<OrderDetail>(page, 'orders/' + order.orderId)).order, p = await post<BillingPreview>(page, 'billing/preview', { orderId: order.orderId, expectedVersion: version, discount: null });
  const issued = await post<Extract<BillingResult, { kind: 'issued' }>>(page, 'billing/issue', { payload: { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: { type: 'standard', customerName: null }, print: false, confirmed: true }, approvalToken: null });
  const base = { invoiceId: issued.invoices[0].id, expectedPaymentVersion: 0, amountPaise: 43050 };
  const payment = paid === 'cash' ? await post<{ paymentId: string }>(page, 'payments/cash', { payload: { ...base, tenderedPaise: 50000, received: true }, approvalToken: null }) : paid === 'upi' ? await post<{ paymentId: string }>(page, 'payments/upi', { payload: { ...base, reference: 'TESTCLOSE' + issued.invoices[0].number.slice(-4) }, approvalToken: null }) : null;
  return { ...issued.invoices[0], reference: order.reference, paymentId: payment?.paymentId ?? '' };
}
async function openDay(page: Page, cash: string) {
  const { serverLocalDate } = await get<BusinessDayView>(page, 'business-day'); await page.getByLabel('Trading date (IST)', { exact: true }).fill(serverLocalDate); await page.getByLabel('Counted opening cash (INR)', { exact: true }).fill(cash);
  await page.getByLabel('I confirm the trading date and counted opening cash.', { exact: true }).check(); await page.getByRole('button', { name: 'Open test business day', exact: true }).click(); await expect(panel(page).getByText('TEST DAY · OPEN')).toBeVisible();
}
async function startClose(page: Page) { await panel(page).getByRole('button', { name: 'Count cash and close the day', exact: true }).click(); const modal = closeDialog(page); await expect(modal.getByRole('heading', { name: /^1\. Still open/ })).toBeVisible(); return modal; }
async function compare(modal: Locator, cash: string) { await modal.getByLabel('Cash counted (INR)').fill(cash); await modal.getByRole('button', { name: 'Compare with the records', exact: true }).click(); await expect(modal.getByRole('heading', { name: '3. Review and close' })).toBeFocused(); }
async function finish(page: Page, modal: Locator) { await modal.getByLabel('I counted the cash and checked these figures.', { exact: false }).check(); await modal.getByRole('button', { name: /^Close business day \d/ }).click(); await expect(modal).toHaveCount(0); await expect(panel(page).getByText(/is closed\./).first()).toBeVisible(); }
async function look(page: Page, scope: Locator) { await noOverflow(page); await contrast(scope); await targets(scope); expect(await scope.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); }
/** Checks and photographs one state at every required width. The window is grown to the full height for the picture only. */
async function survey(page: Page, scope: Locator, name: string, path: (name: string) => string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await look(page, scope);
    const height = await scope.evaluate(e => e.scrollHeight); await page.setViewportSize({ width, height: Math.ceil(height * 1.15) + 400 });
    await scope.screenshot({ path: path(`${name}-${width}.png`) });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
}

test('cash in and out: limit, owner approval, a mistake cancelled and a lost reply never recorded twice', async ({ page }, info) => {
  await signIn(page); const box = panel(page); await expect(drawer(box, 'Expected cash')).toContainText('Should be in the drawerINR 1000.00');
  await box.getByText('Put cash in or take cash out', { exact: true }).click(); await expect(box.getByRole('button', { name: 'Record cash movement', exact: true })).toBeDisabled();
  await box.getByLabel('What is it for?').selectOption({ label: 'Shop supplies' }); await box.getByLabel('Amount (INR)').fill('1.234'); await expect(box.getByText('Enter an amount above zero with at most two decimal places.')).toBeVisible();
  await box.getByLabel('Amount (INR)').fill('200'); await box.getByLabel('Reason', { exact: true }).fill('TEST lemons'); await expect(box.getByLabel('Approving owner staff ID')).toHaveCount(0);
  await box.getByRole('button', { name: 'Record INR 200.00 taken out', exact: true }).click(); await expect(box.getByText('Cash movement recorded.')).toBeVisible(); await expect(drawer(box, 'Expected cash')).toContainText('INR 800.00');

  await box.getByText('Put cash in or take cash out', { exact: true }).click(); await box.getByRole('button', { name: 'Put in', exact: true }).click(); await box.getByLabel('What is it for?').selectOption({ label: 'Extra change or float' }); await box.getByLabel('Amount (INR)').fill('600.00'); await box.getByLabel('Reason', { exact: true }).fill('TEST change');
  await expect(box.getByRole('button', { name: 'Record INR 600.00 put in', exact: true })).toBeDisabled(); await approve(box); await survey(page, box, 'cash-movement', name => info.outputPath(name)); await box.getByRole('button', { name: 'Record INR 600.00 put in', exact: true }).click(); await expect(drawer(box, 'Expected cash')).toContainText('INR 1400.00');
  await box.getByRole('button', { name: 'Entered by mistake: INR 600.00 put in', exact: true }).click(); await box.getByLabel('Why was it wrong?').fill('TEST counted twice'); await approve(box); await box.getByRole('button', { name: 'Cancel INR 600.00 put in', exact: true }).click(); await expect(box.getByText('The entry is cancelled. Both records are kept.')).toBeVisible(); await expect(drawer(box, 'Expected cash')).toContainText('INR 800.00');

  const sent: string[] = []; await page.route('**/business-day/cash-movement', async route => { sent.push(route.request().headers()['idempotency-key'] + route.request().postData()); if (sent.length === 1) { await route.fetch(); await route.abort(); } else await route.continue(); });
  await box.getByText('Put cash in or take cash out', { exact: true }).click(); await box.getByRole('button', { name: 'Put in', exact: true }).click(); await box.getByLabel('What is it for?').selectOption({ label: 'Other cash put in' }); await box.getByLabel('Amount (INR)').fill('50'); await box.getByLabel('Reason', { exact: true }).fill('TEST coins'); await box.getByRole('button', { name: 'Record INR 50.00 put in', exact: true }).click();
  await expect(box.getByRole('alert')).toContainText('Not confirmed'); await expect(box.getByRole('button', { name: 'Entered by mistake: INR 200.00 taken out', exact: true })).toBeDisabled(); await box.screenshot({ path: info.outputPath('cash-held.png') });
  await box.getByRole('button', { name: 'Retry same request', exact: true }).click(); await expect(box.getByText('Cash movement recorded.')).toBeVisible(); expect(sent.length).toBe(2); expect(sent[0]).toBe(sent[1]);
  const cash = await get<CashView>(page, 'business-day/cash'); expect(cash.movements.length).toBe(4); expect(cash.drawer!.expectedPaise).toBe(85000); await expect(drawer(box, 'Expected cash')).toContainText('INR 850.00');
});

test('counter staff record cash without seeing the count or closing, and the kitchen sees neither', async ({ page }, info) => {
  await signIn(page, 'counter'); const box = panel(page); await expect(box.getByText('The owner sees the expected cash.', { exact: false })).toBeVisible(); await expect(drawer(box, 'Expected cash')).toHaveCount(0); await expect(box.getByRole('button', { name: 'Count cash and close the day', exact: true })).toHaveCount(0); await expect(box.getByText(/only the owner|owner can close/i).first()).toBeVisible();
  await box.screenshot({ path: info.outputPath('cash-counter-staff.png') }); await page.getByRole('button', { name: 'Switch staff', exact: true }).click(); await signIn(page, 'kitchen'); await expect(panel(page)).toHaveCount(0); expect((await page.request.get('/api/v1/business-day/cash')).status()).toBe(403);
});

test('closing with open work: blocked policy, a short count, handover, owner approval and the next day', async ({ page }, info) => {
  await signIn(page); await sale(page, 'cash'); const upi = await sale(page, 'upi'), box = panel(page), path = (name: string) => info.outputPath(name);
  await page.route('**/business-day/close-preview', async route => { const response = await route.fetch(), body = await response.json() as { data: ClosePreview }; body.data.blocked = true; body.data.policy = 'block'; await route.fulfill({ response, json: body }); });
  let modal = await startClose(page); await expect(modal.getByText('Finish these before closing.', { exact: false })).toBeVisible(); await expect(modal.getByLabel('Cash counted (INR)')).toHaveCount(0); await modal.screenshot({ path: path('close-blocked.png') }); await modal.getByRole('button', { name: 'Keep the day open', exact: true }).click(); await page.unroute('**/business-day/close-preview');

  modal = await startClose(page); await expect(modal.getByRole('heading', { name: '1. Still open · 2' })).toBeVisible(); await expect(modal.getByText('UPI not verified', { exact: true })).toBeVisible(); await expect(modal.getByText('Unfinished order', { exact: true })).toBeVisible(); await survey(page, modal, 'close-open-work', path);
  await modal.getByLabel('Cash counted (INR)').fill('1250.00'); await expect(modal.getByRole('button', { name: 'Compare with the records', exact: true })).toBeDisabled(); await modal.getByLabel('Who takes over the open work?').selectOption({ label: 'TEST Counter' }); await compare(modal, '1250.00');
  await expect(drawer(modal, 'Drawer at close')).toContainText('Should be in the drawerINR 1280.50'); await expect(modal.getByText('Short by INR 30.50', { exact: true })).toBeVisible(); await expect(modal.getByRole('button', { name: /^Close business day \d/ })).toBeDisabled();
  await modal.getByLabel('Explain the cash difference').fill('TEST coins missing'); await modal.getByLabel('Why does the open work stay open?').fill('TEST bank app offline'); await approve(modal); await survey(page, modal, 'close-review', path);
  // Typing a different count hides the reviewed figures until they are compared again.
  await modal.getByLabel('Cash counted (INR)').fill('1251.00'); await expect(modal.getByRole('heading', { name: '3. Review and close' })).toHaveCount(0); await compare(modal, '1250.00'); await finish(page, modal);

  await expect(box.getByText('Backed up', { exact: true })).toBeVisible({ timeout: 25_000 }); await expect(box.getByRole('heading', { name: 'Carried over from the last close · 2' })).toBeVisible(); expect((await box.getByText(/is closed\. Short by/).boundingBox())!.y).toBeLessThan((await page.getByLabel('Trading date (IST)', { exact: true }).boundingBox())!.y); await survey(page, box, 'day-closed', path); await expect(page.locator('.topbar')).toContainText('Day not confirmed');
  await openDay(page, '1250.00'); await expect(box.getByText(/is closed\./)).toHaveCount(0); await expect(box.getByText('TEST Counter is responsible · TEST bank app offline').first()).toBeVisible(); await survey(page, box, 'day-carried', path);
  await post(page, 'payments/confirm', { payload: { paymentId: upi.paymentId, expectedVersion: 1, channel: 'merchant-app', reference: null, note: null, reuseReview: null, verified: true }, approvalToken: null }); await page.getByRole('button', { name: 'Reload business day', exact: true }).click(); await expect(box.getByRole('heading', { name: /^Carried over/ })).toHaveCount(0); await expect(drawer(box, 'Expected cash')).toContainText('INR 1250.00');

  await box.getByRole('button', { name: /^Open the close of/ }).first().click(); const record = page.getByRole('dialog', { name: /^Close of business day/ }); await expect(record.getByText('Short by INR 30.50', { exact: true })).toBeVisible(); await expect(record.getByText('Settled since', { exact: false }).first()).toBeVisible(); await survey(page, record, 'close-record', path); await record.getByRole('button', { name: 'Close this record', exact: true }).click(); await expect(record).toHaveCount(0);
});

test('a sale made during the count is never missed, and a lost reply closes the day once', async ({ page, context }, info) => {
  test.setTimeout(60_000);
  await signIn(page); const box = panel(page); const modal = await startClose(page); await expect(modal.getByText('Every bill, payment, refund, table and print is settled.')).toBeVisible(); await expect(modal.getByLabel('Who takes over the open work?')).toHaveCount(0);
  await compare(modal, '1250.00'); await expect(modal.getByText('Exact', { exact: true })).toBeVisible(); await expect(modal.getByLabel('Approving owner staff ID')).toHaveCount(0); await sale(page, 'cash'); await modal.getByLabel('I counted the cash and checked these figures.', { exact: false }).check(); await modal.getByRole('button', { name: /^Close business day \d/ }).click();
  await expect(modal.getByRole('alert')).toBeVisible(); await expect(modal.getByText('Short by INR 430.50', { exact: true })).toBeVisible(); await expect(modal.getByLabel('I counted the cash and checked these figures.', { exact: false })).not.toBeChecked(); await modal.screenshot({ path: info.outputPath('close-changed.png') });
  await context.setOffline(true); await expect(modal.getByText('Disconnected. The day cannot be closed now.')).toBeVisible({ timeout: 25_000 }); await expect(modal.getByRole('button', { name: 'Check again', exact: true })).toBeDisabled(); await modal.screenshot({ path: info.outputPath('close-disconnected.png') }); await context.setOffline(false); await expect(modal.getByText('Disconnected. The day cannot be closed now.')).toHaveCount(0, { timeout: 25_000 });

  await compare(modal, '1680.50'); let sent = 0; await page.route('**/business-day/close', async route => { sent++; if (sent === 1) { await route.fetch(); await route.abort(); } else await route.continue(); });
  await modal.getByLabel('I counted the cash and checked these figures.', { exact: false }).check(); await modal.getByRole('button', { name: /^Close business day \d/ }).click(); await expect(box.getByRole('alert')).toContainText('Not confirmed');
  // The server did close the day, so its dialog goes away; the unconfirmed request must stay in view until its outcome is known.
  await expect(modal).toHaveCount(0); await expect(box.getByRole('alert')).toContainText('Not confirmed'); await box.screenshot({ path: info.outputPath('close-held.png') }); await box.getByRole('button', { name: 'Retry same request', exact: true }).click(); await expect(box.getByText(/is closed\. Exact\./)).toBeVisible(); await expect(box.getByText('No business day is open.', { exact: false })).toBeVisible(); expect((await get<{ closes: unknown[] }>(page, 'business-day/closes')).closes.length).toBe(2);
  await expect(box.getByText('Backed up', { exact: true })).toBeVisible({ timeout: 25_000 });
});

test('a failed backup keeps the close, warns until repaired and is covered by a later copy', async ({ page }, info) => {
  test.setTimeout(90_000); const { backupPath } = evidence(); await signIn(page); const box = panel(page); await openDay(page, '1680.50'); expect(existsSync(backupPath)).toBe(true);
  const other = await page.context().browser()!.newContext({ baseURL: origin }), second = await other.newPage(); await signIn(second); const waiting = await startClose(second);
  renameSync(backupPath, backupPath + '-moved'); writeFileSync(backupPath, 'TEST: a file where the backup folder should be');
  try {
    const modal = await startClose(page); await compare(modal, '1680.50'); await finish(page, modal); await expect(waiting).toHaveCount(0); await expect(panel(second).getByText('This business day was closed on another device.')).toBeVisible(); await other.close(); const alert = box.getByRole('alert').filter({ hasText: 'The backup after closing' }); await expect(alert).toBeVisible({ timeout: 40_000 }); await expect(alert).toContainText('The close itself is saved.'); await expect(box.getByText('Backup failed', { exact: true })).toBeVisible(); await survey(page, box, 'backup-failed', name => info.outputPath(name));
  } finally { unlinkSync(backupPath); renameSync(backupPath + '-moved', backupPath); }
  await box.getByRole('button', { name: 'Review backups and try again', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Restaurant settings.' })).toBeVisible(); await post(page, 'backups', { confirmed: true });
  await nav(page, 'Overview'); await expect(async () => { await page.getByRole('button', { name: 'Reload business day', exact: true }).click(); await expect(box.getByText('Backed up later', { exact: true })).toBeVisible({ timeout: 1500 }); }).toPass({ timeout: 45_000 }); await expect(box.getByRole('alert').filter({ hasText: 'The backup after closing' })).toHaveCount(0);
  await box.getByText('Earlier closes', { exact: true }).click(); await expect(box.getByRole('button', { name: /^Open the close of/ })).toHaveCount(3); await box.screenshot({ path: info.outputPath('close-history.png') }); expect((await get<BusinessDayView>(page, 'business-day')).active).toBeNull();
});
