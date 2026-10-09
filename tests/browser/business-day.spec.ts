import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { shiftDate, type BusinessDayView } from '../../src/shared/business-day-contracts';

const credential = () => (JSON.parse(readFileSync(resolve('data/browser-checks/business-day-credentials.json'), 'utf8')) as { ownerCredential: string }).ownerCredential;
async function signIn(page: Page, role = 'owner') {
  await page.goto('/'); if (role === 'owner') await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill(`test.${role}`); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel(role === 'owner' ? 'Owner password' : 'Staff PIN', { exact: true }).fill(role === 'owner' ? credential() : role === 'counter' ? '246810' : '135790');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
}
const panel = (page: Page) => page.getByRole('region', { name: 'Business day', exact: true });
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
async function shot(page: Page, path: string) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path, fullPage: true }); }
async function view(page: Page): Promise<BusinessDayView> { const response = await page.request.get('/api/v1/business-day'); return (await response.json() as { data: BusinessDayView }).data; }
async function fillOpening(page: Page, date: string) { await page.getByLabel('Trading date (IST)', { exact: true }).fill(date); await page.getByLabel('Counted opening cash (INR)', { exact: true }).fill('1000.29'); await page.getByLabel('I confirm the trading date and counted opening cash.', { exact: true }).check(); }

for (const width of [1366, 1024, 768, 390, 683]) test(`explicit opening empty/focus/invalid at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await signIn(page); await expect(panel(page)).toContainText('No business day is open.'); await noOverflow(page);
  await page.getByLabel('Trading date (IST)', { exact: true }).focus(); await expect(page.getByLabel('Trading date (IST)', { exact: true })).toBeFocused(); expect(await page.getByLabel('Trading date (IST)', { exact: true }).evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
  expect(await page.getByLabel('Counted opening cash (INR)', { exact: true }).inputValue()).toBe('');
  for (const control of await panel(page).locator('button,input:not([type=checkbox])').all()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await panel(page).locator('.catalogue-check').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.emulateMedia({ reducedMotion: 'reduce' }); expect(await page.getByRole('button', { name: 'Open test business day', exact: true }).evaluate(e => getComputedStyle(e).transitionDuration)).toBe('0s');
  await shot(page, info.outputPath(`day-empty-${width}.png`)); await page.getByLabel('Counted opening cash (INR)', { exact: true }).fill('1.001'); await page.getByRole('button', { name: 'Open test business day', exact: true }).click(); await expect(panel(page).getByRole('alert')).toContainText('Check the trading date'); await expect(page.getByLabel('Counted opening cash (INR)', { exact: true })).toHaveAttribute('aria-invalid', 'true'); await noOverflow(page); await shot(page, info.outputPath(`day-invalid-${width}.png`));
});
test('opening handles loading/service failure, disconnected state and conflicts without claiming a save', async ({ page, context }, info) => {
  await signIn(page); await expect(panel(page)).toContainText('No business day is open.'); const current = await view(page);
  let release!: () => void; const gate = new Promise<void>(r => { release = r; }); await page.route('**/api/v1/business-day', async route => { await gate; await route.abort(); });
  await page.getByRole('button', { name: 'Reload business day', exact: true }).click(); await expect(panel(page).getByRole('status')).toContainText('Checking business day'); await expect(page.getByRole('button', { name: 'Open test business day', exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-loading.png')); release(); await expect(panel(page).getByRole('alert')).toBeVisible(); await expect(page.getByRole('button', { name: 'Open test business day', exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-service-error.png')); await page.unroute('**/api/v1/business-day');
  await page.getByRole('button', { name: 'Reload business day', exact: true }).click(); await expect(page.getByRole('button', { name: 'Open test business day', exact: true })).toBeEnabled(); await fillOpening(page, current.serverLocalDate);
  await page.route('**/api/v1/business-day/open', route => route.fulfill({ status: 422, json: { error: { code: 'INVALID_TRADING_DATE', message: 'Choose a trading date within the current opening date window.' } } }));
  await page.getByRole('button', { name: 'Open test business day', exact: true }).click(); await expect(panel(page).getByRole('alert')).toContainText('Reload to review the current allowed dates'); await expect(page.getByLabel('Trading date (IST)', { exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-date-reload.png')); await page.unroute('**/api/v1/business-day/open');
  const discard = page.waitForEvent('dialog').then(dialog => dialog.accept()); await Promise.all([discard, page.getByRole('button', { name: 'Reload business day', exact: true }).click()]); await expect(page.getByRole('button', { name: 'Open test business day', exact: true })).toBeEnabled(); await fillOpening(page, current.serverLocalDate);
  await page.route('**/api/v1/business-day/open', route => route.fulfill({ status: 409, json: { error: { code: 'DAY_ALREADY_OPEN', message: 'A business day is already open. Reload to view it.' } } }));
  await page.getByRole('button', { name: 'Open test business day', exact: true }).click(); await expect(panel(page).getByRole('alert')).toContainText('already open'); await expect(page.getByRole('button', { name: 'Open test business day', exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-conflict.png')); await page.unroute('**/api/v1/business-day/open');
  await context.setOffline(true); await expect(panel(page)).toContainText('Local service disconnected.'); await expect(page.getByRole('button', { name: 'Reload business day', exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-disconnected.png')); await context.setOffline(false);
});
test('operator opens explicit prior date with held identical retry and persistent saved facts', async ({ page }, info) => {
  await signIn(page, 'counter'); await expect(panel(page)).toContainText('No business day is open.'); const current = await view(page); const date = shiftDate(current.serverLocalDate, -2); await fillOpening(page, date);
  const keys: string[] = []; const bodies: string[] = []; let lost = true; let release!: () => void; const gate = new Promise<void>(r => { release = r; });
  await page.route('**/api/v1/business-day/open', async route => { keys.push(route.request().headers()['idempotency-key']); bodies.push(route.request().postData()!); if (lost) { lost = false; await gate; await route.fetch(); await route.abort(); } else await route.continue(); });
  await page.getByRole('button', { name: 'Open test business day', exact: true }).click(); await expect(page.getByRole('button', { name: 'Saving opening…', exact: true })).toBeDisabled(); await expect(page.getByLabel('Trading date (IST)', { exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-saving.png')); release();
  await expect(panel(page).getByRole('alert')).toContainText('Opening not confirmed'); await expect(page.getByLabel('Counted opening cash (INR)', { exact: true })).toBeDisabled(); await shot(page, info.outputPath('day-unconfirmed.png'));
  await page.getByRole('button', { name: 'Retry same opening', exact: true }).click(); await expect(panel(page).getByRole('status').filter({ hasText: 'saved' })).toContainText('1000.29'); expect(keys[0]).toBe(keys[1]); expect(bodies[0]).toBe(bodies[1]);
  await expect(panel(page)).toContainText(`Trading date ${date}`); await expect(panel(page)).toContainText('TEST Counter'); await expect(panel(page)).toContainText('Cutoff reminder reached'); await expect(panel(page)).toContainText('never closes the day'); await expect(page.locator('.topbar')).toContainText(`Day ${date}`); await shot(page, info.outputPath('day-save-confirmation.png'));
  await page.unroute('**/api/v1/business-day/open'); await page.reload(); await expect(panel(page)).toContainText(`Trading date ${date}`); await expect(panel(page)).toContainText('INR 1000.29'); expect((await view(page)).active?.openingFloatPaise).toBe(100029);
});
test('saved day reflows with contrast/focus and kitchen receives no opening cash', async ({ page }, info) => {
  await signIn(page); await expect(panel(page)).toContainText('TEST DAY');
  for (const width of [1366, 1024, 768, 390, 683]) { await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await noOverflow(page); await page.getByRole('button', { name: 'Reload business day', exact: true }).focus(); await expect(page.getByRole('button', { name: 'Reload business day', exact: true })).toBeFocused(); await shot(page, info.outputPath(`day-saved-${width}.png`)); }
  const failures = await panel(page).evaluate(root => {
    const lum = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(n => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
    return [...root.querySelectorAll<HTMLElement>('p,h2,h3,dt,dd,button,.ab-badge')].filter(e => e.offsetWidth && e.offsetHeight).flatMap(e => { let p: HTMLElement | null = e; let bg = 'rgb(255,255,255)'; while (p) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; } p = p.parentElement; } const a = lum(getComputedStyle(e).color), b = lum(bg); const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05); return ratio < 4.5 ? [`${e.textContent}: ${ratio.toFixed(2)}`] : []; });
  }); expect(failures).toEqual([]);
  await page.getByRole('button', { name: 'Switch staff', exact: true }).click(); await signIn(page, 'kitchen'); await expect(panel(page)).toHaveCount(0); expect((await page.request.get('/api/v1/business-day')).status()).toBe(403);
});

test('owner edits validated opening policies and saved day retains its original snapshot', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 }); await signIn(page); const original = (await view(page)).active;
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  const section = (name: string) => page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name, exact: true });
  await expect(page.getByRole('heading', { name: 'Restaurant configuration', exact: true })).toBeVisible();
  for (const width of [1366, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await section('Printing and day').click(); await expect(page.getByLabel('Previous trading dates allowed (days)', { exact: true })).toHaveValue('3'); await noOverflow(page); await shot(page, info.outputPath(`day-policy-window-${width}.png`));
    await section('Permissions').click(); await expect(page.getByLabel('Business-day opening', { exact: true })).toHaveValue('operator'); await noOverflow(page); await shot(page, info.outputPath(`day-policy-permission-${width}.png`));
  }
  await section('Printing and day').click(); await page.getByLabel('Previous trading dates allowed (days)', { exact: true }).fill('-1'); await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByLabel('Previous trading dates allowed (days)', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Previous trading dates allowed (days)', { exact: true }).fill('0'); await section('Permissions').click(); await page.getByLabel('Business-day opening', { exact: true }).selectOption('owner'); await page.getByLabel('Reason for change', { exact: true }).fill('TEST opening policy alternate'); await page.getByLabel('Owner password to approve', { exact: true }).fill(credential()); await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved revision 2.' })).toBeVisible();
  const current = await view(page); expect(current.policy.opener).toBe('owner'); expect(current.policy.openingDateWindowDays).toBe(0); expect(current.active).toEqual(original); expect(current.active?.policy.opener).toBe('operator'); expect(current.active?.policy.openingDateWindowDays).toBe(3);
});
