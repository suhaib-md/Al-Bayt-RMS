import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { sampleCatalogue } from '../../src/shared/catalogue-contracts';

const credential = () => (JSON.parse(readFileSync(resolve('data/browser-checks/catalogue-credentials.json'), 'utf8')) as { ownerCredential: string }).ownerCredential;
async function menu(page: Page, staff = 'owner') {
  await page.goto('/'); if (staff === 'owner') await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill(`test.${staff}`); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel(staff === 'owner' ? 'Owner password' : 'Staff PIN', { exact: true }).fill(staff === 'owner' ? credential() : staff === 'counter' ? '246810' : '135790');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
  if (await page.getByRole('button', { name: 'Menu', exact: true }).isVisible()) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Menu catalogue', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Local menu', exact: true })).toBeVisible();
}
const section = (page: Page, name: string) => page.getByRole('navigation', { name: 'Menu sections' }).getByRole('button', { name, exact: true });
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
function fixtureMenu() { const c = sampleCatalogue(); c.items.forEach(i => { i.variants.forEach(v => { v.taxProfileId = 'test-zero'; }); i.groups.forEach(g => g.options.forEach(o => { o.taxProfileId = 'test-zero'; })); }); c.charges.forEach(c => { c.taxProfileId = 'test-zero'; }); return c; }
async function stage(page: Page, content = fixtureMenu()) {
  await section(page, 'Maintain menu').click(); await expect(page.getByLabel('Import menu JSON file')).toBeEnabled(); /* setInputFiles ignores the disabled state while the menu loads */ await page.getByLabel('Import menu JSON file').setInputFiles({ name: 'TEST-menu.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) });
  await expect(page.getByLabel('English operational name')).toHaveValue(content.items[0].name); await page.getByRole('button', { name: 'Validate staged menu', exact: true }).click(); await expect(page.getByText('Validation passed', { exact: true })).toBeVisible();
}
async function confirmImport(page: Page, reason: string) { await page.getByLabel('Reason for import').fill(reason); await page.getByLabel('Owner password for import').fill(credential()); await page.getByRole('button', { name: 'Approve menu import', exact: true }).click(); }
async function selectFull(page: Page) { await section(page, 'Browse').click(); await page.getByRole('button', { name: 'View TEST Chicken Biryani', exact: true }).click(); await page.getByLabel('Portion (required)').selectOption('test-full'); }
async function screenshot(page: Page, path: string) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path, fullPage: true }); }

for (const viewport of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 768, height: 768 }, { width: 390, height: 844 }]) test(`empty catalogue and maintenance at ${viewport.width}px`, async ({ page }, info) => {
  await page.setViewportSize(viewport); await menu(page); await expect(page.getByText('No menu imported yet.', { exact: false })).toBeVisible(); await noOverflow(page);
  await page.getByLabel('Search menu').focus(); await expect(page.getByLabel('Search menu')).toBeFocused(); expect(await page.getByLabel('Search menu').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  await screenshot(page, info.outputPath(`menu-empty-${viewport.width}.png`)); await section(page, 'Maintain menu').click(); await page.getByRole('button', { name: 'Stage TEST sample', exact: true }).click(); await noOverflow(page);
  await page.getByLabel('Half price (INR)').fill('-1'); await expect(page.getByLabel('Half price (INR)')).toHaveAttribute('aria-invalid', 'true'); await page.getByRole('button', { name: 'Validate staged menu', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('invalid portion prices');
  await screenshot(page, info.outputPath(`menu-maintenance-${viewport.width}.png`));
});

test('approved import, portion and modifier review, explicit charges and invalid file preservation', async ({ page }, info) => {
  await menu(page); await stage(page); await confirmImport(page, 'TEST first catalogue'); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 1.' })).toBeVisible();
  await selectFull(page); await page.getByRole('button', { name: 'Review selection', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Preparation: choose 1 to 1');
  await page.getByLabel('Mild · INR 0.00', { exact: true }).check(); await page.getByLabel('Extra egg · INR 25.00', { exact: true }).check(); await page.getByLabel('TEST Packaging · INR 10.00 / item', { exact: true }).check(); await page.getByLabel('Preparation note', { exact: false }).fill('No onion');
  await page.getByRole('button', { name: 'Review selection', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Selection validated' })).toContainText('Explicit item charge');
  await screenshot(page, info.outputPath('menu-selection.png'));
  await page.getByLabel('Include archived items').check(); await expect(page.getByRole('heading', { name: 'TEST Archived dish', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'View TEST Archived dish', exact: true }).click(); await expect(page.getByRole('button', { name: 'Review selection', exact: true })).toBeDisabled();
  await stage(page); await page.getByLabel('Import menu JSON file').setInputFiles({ name: 'TEST-invalid.json', mimeType: 'application/json', buffer: Buffer.from('{malformed') }); await expect(page.getByRole('alert')).toContainText('valid menu JSON');
  await section(page, 'Browse').click(); await expect(page.getByRole('heading', { name: 'TEST Chicken Biryani', exact: true })).toBeVisible(); await screenshot(page, info.outputPath('menu-invalid-import.png'));
});

test('unconfirmed import retries identical body/key and conflicts require reload', async ({ page }, info) => {
  await menu(page); const updated = fixtureMenu(); updated.sourceRevision = 'TEST-local-2'; await stage(page, updated);
  const keys: string[] = []; const bodies: string[] = []; let lost = true;
  await page.route('**/api/v1/catalogue/import', async route => { keys.push(route.request().headers()['idempotency-key']); bodies.push(route.request().postData()!); if (lost) { lost = false; await route.fetch(); await route.abort(); } else await route.continue(); });
  await confirmImport(page, 'TEST import retry'); await expect(page.getByRole('alert')).toContainText('Save not confirmed'); await expect(page.getByRole('button', { name: 'Approve menu import', exact: true })).toBeDisabled(); await screenshot(page, info.outputPath('menu-unconfirmed.png'));
  await page.getByRole('button', { name: 'Retry same save', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 2.' })).toBeVisible(); expect(keys[0]).toBe(keys[1]); expect(bodies[0]).toBe(bodies[1]);
  await page.unroute('**/api/v1/catalogue/import'); await stage(page, updated); await page.route('**/api/v1/catalogue/import', route => route.fulfill({ status: 409, json: { error: { code: 'VERSION_CONFLICT', message: 'The catalogue changed. Reload and review before saving.' } } }));
  await confirmImport(page, 'TEST conflicting import'); await expect(page.getByRole('alert')).toContainText('catalogue changed'); await screenshot(page, info.outputPath('menu-conflict.png'));
  await page.unroute('**/api/v1/catalogue/import'); page.on('dialog', dialog => dialog.accept()); await page.getByRole('button', { name: 'Reload catalogue', exact: true }).click(); await expect(page.getByLabel('English operational name')).toHaveCount(0);
});

test('local availability, expiring approved override and history remain distinct from website publication', async ({ page }, info) => {
  await menu(page); await selectFull(page); await page.getByLabel('Reason for menu change').fill('TEST availability browser check'); await page.getByRole('button', { name: 'Mark unavailable', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 3.' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Review selection', exact: true })).toBeDisabled(); await screenshot(page, info.outputPath('menu-unavailable.png'));
  await page.getByRole('button', { name: 'Mark available', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 4.' })).toBeVisible();
  await page.getByLabel('Local override price (INR)').fill('190.29'); const future = new Date(Date.now() + 10 * 60_000); future.setSeconds(0, 0); const local = new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0, 16); await page.getByLabel('Override expiry (this device time)').fill(local);
  await page.getByLabel('Owner password for override').fill(credential()); await page.getByRole('button', { name: 'Approve local override', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 5.' })).toBeVisible(); await expect(page.getByRole('region', { name: 'Item selection' })).toContainText('Master: INR 180.00'); await screenshot(page, info.outputPath('menu-override.png'));
  await page.getByLabel('Owner password for override').fill(credential()); await page.getByRole('button', { name: 'Remove local override', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 6.' })).toBeVisible();
  await section(page, 'History').click(); await expect(page.getByRole('heading', { name: 'Revision 6', exact: false })).toBeVisible(); await screenshot(page, info.outputPath('menu-history.png'));
});

test('populated responsive menu, focus, touch controls, contrast and reduced-motion reflow', async ({ page }, info) => {
  await menu(page); await selectFull(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1366, 1024, 768, 390, 683]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await noOverflow(page); await page.getByLabel('Portion (required)').focus(); await expect(page.getByLabel('Portion (required)')).toBeFocused();
    for (const control of await page.locator('.catalogue-screen button,.catalogue-screen input:not([type=checkbox]),.catalogue-screen select').all()) if (await control.isVisible()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await screenshot(page, info.outputPath(`menu-populated-${width}.png`));
  }
  const failures = await page.evaluate(() => {
    const lum = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(n => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
    return [...document.querySelectorAll<HTMLElement>('.catalogue-screen p,.catalogue-screen h2,.catalogue-screen h3,.catalogue-screen button,.catalogue-screen label,.catalogue-screen legend,.catalogue-screen .ab-badge')].filter(e => e.offsetWidth && e.offsetHeight).flatMap(e => { let p: HTMLElement | null = e; let bg = 'rgb(255,255,255)'; while (p) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; } p = p.parentElement; } const a = lum(getComputedStyle(e).color), b = lum(bg); const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05); return ratio < 4.5 ? [`${e.textContent}: ${ratio.toFixed(2)}`] : []; });
  }); expect(failures).toEqual([]); expect(await page.getByRole('button', { name: 'Review selection', exact: true }).evaluate(e => getComputedStyle(e).transitionDuration)).toBe('0s');
});

test('operator browsing excludes owner controls and handles loading, service failure and disconnected state', async ({ page, context }, info) => {
  await menu(page, 'counter'); await expect(section(page, 'Maintain menu')).toHaveCount(0); await selectFull(page); await expect(page.getByRole('button', { name: 'Mark unavailable', exact: true })).toHaveCount(0); await expect(page.getByLabel('Owner password for override')).toHaveCount(0);
  await page.getByLabel('Search menu').fill('not-a-dish'); await expect(page.getByText('No matching items.', { exact: false })).toBeVisible(); await page.getByLabel('Search menu').fill('');
  let release!: () => void; const gate = new Promise<void>(r => { release = r; }); await page.route('**/api/v1/catalogue', async route => { await gate; await route.abort(); }); await page.getByRole('button', { name: 'Reload catalogue', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Loading catalogue' })).toBeVisible(); await screenshot(page, info.outputPath('menu-loading.png')); release(); await expect(page.getByRole('alert')).toBeVisible(); await screenshot(page, info.outputPath('menu-service-error.png')); await page.unroute('**/api/v1/catalogue');
  await context.setOffline(true); await expect(page.locator('.catalogue-screen').getByText('Local service disconnected.', { exact: false })).toBeVisible(); await expect(page.getByRole('button', { name: 'Review selection', exact: true })).toBeDisabled(); await screenshot(page, info.outputPath('menu-disconnected.png')); await context.setOffline(false);
});

test('archived override cleanup stays approved and raw import edits warn before reload', async ({ page }, info) => {
  await menu(page); await selectFull(page); await page.getByLabel('Reason for menu change').fill('TEST archived override cleanup'); await page.getByLabel('Local override price (INR)').fill('195.00');
  const future = new Date(Date.now() + 10 * 60_000); const local = new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0,16); await page.getByLabel('Override expiry (this device time)').fill(local);
  await page.getByLabel('Owner password for override').fill(credential()); await page.getByRole('button', { name: 'Approve local override', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 7.' })).toBeVisible();
  const archived = fixtureMenu(); archived.items[0].active = false; archived.items[0].variants[1].active = false; await stage(page, archived); await confirmImport(page, 'TEST archive retained portion'); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 8.' })).toBeVisible();
  await section(page, 'Browse').click(); await page.getByLabel('Include archived items').check(); await page.getByRole('button', { name: 'View TEST Chicken Biryani', exact: true }).click(); await page.getByLabel('Portion (required)').selectOption('test-full'); await expect(page.getByRole('button', { name: 'Review selection', exact: true })).toBeDisabled(); await expect(page.getByRole('button', { name: 'Approve local override', exact: true })).toBeDisabled();
  await page.getByLabel('Reason for menu change').fill('TEST remove archived override'); await page.getByLabel('Owner password for override').fill(credential()); await page.getByRole('button', { name: 'Remove local override', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved catalogue revision 9.' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Remove local override', exact: true })).toHaveCount(0); await screenshot(page, info.outputPath('menu-archived-cleanup.png'));
  await section(page, 'Maintain menu').click(); await page.getByText('Complete menu data:', { exact: false }).click(); await page.getByLabel('Complete menu JSON').fill('{TEST unfinished');
  const dialog = page.waitForEvent('dialog').then(async confirmation => { expect(confirmation.message()).toContain('Discard unsaved edits'); await confirmation.dismiss(); }); await Promise.all([dialog, page.getByRole('button', { name: 'Reload catalogue', exact: true }).click()]); await expect(page.getByLabel('Complete menu JSON')).toHaveValue('{TEST unfinished');
});
