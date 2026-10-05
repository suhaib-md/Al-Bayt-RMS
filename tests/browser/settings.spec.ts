import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';

const credential = () => (JSON.parse(readFileSync(resolve('data/browser-checks/credentials.json'), 'utf8')) as { ownerCredential: string }).ownerCredential;
async function settings(page: Page) {
  await page.goto('/'); await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill('test.owner'); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Owner password', { exact: true }).fill(credential()); await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
  if (await page.getByRole('button', { name: 'Menu', exact: true }).isVisible()) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Restaurant configuration', exact: true })).toBeVisible();
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const section = (page: Page, name: string) => page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name, exact: true });

for (const viewport of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 768, height: 768 }, { width: 390, height: 844 }]) {
  test(`settings pending states and reusable controls at ${viewport.width}px`, async ({ page }, info) => {
    await page.setViewportSize(viewport); await settings(page);
    await expect(page.getByText('Unconfigured', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Restaurant name')).toHaveValue(''); await noOverflow(page);
    if (viewport.width === 1366) {
      expect((await page.locator('.sidebar').boundingBox())!.width).toBe(208);
      expect((await page.locator('.topbar').boundingBox())!.height).toBe(64);
    }
    await page.getByLabel('Restaurant name').focus(); await expect(page.getByLabel('Restaurant name')).toBeFocused();
    expect(await page.getByLabel('Restaurant name').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
    await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath(`settings-${viewport.width}.png`), fullPage: true });
    for (const name of ['Tables and hours', 'Printing and day', 'Permissions', 'Tax', 'History']) { await section(page, name).click(); await noOverflow(page); }
    await expect(page.getByText('No settings revisions saved yet.', { exact: true })).toBeVisible();
    await section(page, 'Tax').click(); await expect(page.getByLabel('Registration status')).toHaveValue('pending');
    await expect(page.getByLabel('Financial profile status')).toHaveValue('pending');
    for (const control of await page.locator('button,input,select').all()) if (await control.isVisible() && !await control.isDisabled()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath(`tax-pending-${viewport.width}.png`), fullPage: true });
  });
}

test('settings validation, owner confirmation, reload and historical snapshots', async ({ page }, info) => {
  await settings(page);
  await page.getByLabel('Contact email').fill('invalid-email'); await page.getByRole('button', { name: 'Save revision', exact: true }).click();
  await expect(page.getByLabel('Contact email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('Contact email'); await expect(page.getByRole('alert')).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-invalid.png'), fullPage: true });
  await page.getByLabel('Contact email').fill(''); await page.getByLabel('Restaurant name').fill('TEST Original Restaurant');
  await page.getByLabel('Restaurant address').fill('TEST Address'); await page.getByLabel('Receipt identity text').fill('TEST RECEIPT IDENTITY');
  await page.getByLabel('Reason for change').fill('TEST first settings');
  await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Enter your owner password');
  await page.getByLabel('Owner password to approve').fill(credential()); await page.getByRole('button', { name: 'Save revision', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved revision 1.' })).toBeVisible();
  await page.getByLabel('Restaurant name').fill('TEST Revised Restaurant');
  await section(page, 'Tables and hours').click(); await page.getByRole('button', { name: 'Add table', exact: true }).click();
  await page.getByLabel('Table label', { exact: true }).fill('TEST Table 01'); await page.getByLabel('Seats', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Add opening interval', exact: true }).click(); await page.getByLabel('Open or closed').selectOption('true');
  await expect(page.getByLabel('Opens at')).toBeDisabled();
  await section(page, 'Printing and day').click(); await page.getByLabel('Opening float (INR)', { exact: true }).fill('1000.29');
  await page.getByLabel('Reason for change').fill('TEST revised table and day'); await page.getByLabel('Owner password to approve').fill(credential());
  await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved revision 2.' })).toBeVisible();
  await page.reload(); await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST Revised Restaurant');
  await section(page, 'Printing and day').click(); await expect(page.getByLabel('Opening float (INR)')).toHaveValue('1000.29');
  await section(page, 'History').click(); await page.getByRole('button', { name: 'View revision 1', exact: true }).click();
  const snapshot = page.getByRole('region', { name: 'Revision 1 snapshot' }); await expect(snapshot).toContainText('TEST Original Restaurant'); await expect(snapshot).not.toContainText('TEST Revised Restaurant');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-history.png'), fullPage: true });
});

test('unconfirmed write retries the same operation and retains input; stale changes require review', async ({ page }, info) => {
  await settings(page); await page.getByLabel('Restaurant name').fill('TEST Retry Restaurant');
  await page.getByLabel('Reason for change').fill('TEST safe retry'); await page.getByLabel('Owner password to approve').fill(credential());
  const keys: string[] = []; let lost = true;
  await page.route('**/api/v1/settings', async route => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    keys.push(route.request().headers()['idempotency-key']);
    if (lost) { lost = false; await route.fetch(); await route.abort(); } else await route.continue();
  });
  await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Save outcome is unconfirmed');
  await expect(page.getByLabel('Restaurant name')).toBeDisabled(); await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST Retry Restaurant');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-unconfirmed.png'), fullPage: true });
  await page.getByRole('button', { name: 'Retry same save', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'Saved revision 3.' })).toBeVisible();
  expect(keys).toHaveLength(2); expect(keys[0]).toBe(keys[1]); await page.unroute('**/api/v1/settings');
  await page.route('**/api/v1/settings', async route => {
    if (route.request().method() === 'POST') await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: { code: 'VERSION_CONFLICT', message: 'Settings changed. Reload and review them before saving.' } }) });
    else await route.continue();
  });
  await page.getByLabel('Restaurant name').fill('TEST stale intent'); await page.getByLabel('Reason for change').fill('TEST conflict'); await page.getByLabel('Owner password to approve').fill(credential());
  await page.getByRole('button', { name: 'Save revision', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Settings changed');
  await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST stale intent'); await expect(page.getByRole('button', { name: 'Reload and review settings', exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-conflict.png'), fullPage: true });
  page.on('dialog', dialog => dialog.dismiss());
});

test('scheduled settings keep current revision visible and preserve edits across workspace navigation', async ({ page }, info) => {
  await settings(page); await page.getByLabel('Restaurant name').fill('TEST Scheduled Restaurant');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST Scheduled Restaurant');
  await page.getByLabel('Effective date and time (IST)').fill('2030-01-02T11:30'); await page.getByLabel('Reason for change').fill('TEST scheduled revision');
  await page.getByLabel('Owner password to approve').fill(credential()); await page.getByRole('button', { name: 'Save revision', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved revision 4.' })).toBeVisible();
  await expect(page.getByText('A future revision is scheduled', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Reload saved settings', exact: true }).click();
  await expect(page.getByText('Active revision: 3', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST Scheduled Restaurant');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-scheduled.png'), fullPage: true });
});

test('settings loading, unavailable and disconnected states; reflow, reduced motion and text contrast', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 683, height: 384 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/settings', async route => { await gate; await route.abort(); });
  // Navigate manually since the shared helper waits for the loaded configuration.
  await page.goto('/'); await page.getByRole('button', { name: 'Owner password', exact: true }).click();
  await page.getByLabel('Staff ID').fill('test.owner'); await page.getByRole('button', { name: 'Continue' }).click(); await page.getByLabel('Owner password', { exact: true }).fill(credential()); await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Menu', exact: true }).click(); await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('Loading restaurant settings…', { exact: true })).toBeVisible(); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-loading.png'), fullPage: true }); release();
  await expect(page.getByRole('button', { name: 'Retry settings', exact: true })).toBeVisible(); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-unavailable.png'), fullPage: true });
  await page.unroute('**/api/v1/settings'); await page.getByRole('button', { name: 'Retry settings', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Restaurant configuration', exact: true })).toBeVisible();
  await page.getByLabel('Restaurant name').fill('TEST preserved offline edit'); await context.setOffline(true);
  await expect(page.getByRole('button', { name: 'Save revision', exact: true })).toBeDisabled(); await expect(page.getByText('Disconnected. Keep your changes open;', { exact: false })).toBeVisible(); await noOverflow(page);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath('settings-disconnected-reflow.png'), fullPage: true });
  await context.setOffline(false); await expect(page.getByRole('button', { name: 'Save revision', exact: true })).toBeEnabled({ timeout: 15000 }); await expect(page.getByLabel('Restaurant name')).toHaveValue('TEST preserved offline edit');
  expect(await section(page, 'Tax').evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
  const contrast = await page.evaluate(() => {
    const lum = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0,3).map(Number).map(value => { const channel = value / 255; return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [.2126,.7152,.0722][index], 0);
    return [...document.querySelectorAll<HTMLElement>('.settings-screen p,.settings-screen label,.settings-screen button,.settings-screen .ab-hint,.settings-screen .ab-badge')].filter(element => element.offsetWidth && element.offsetHeight && !element.matches(':disabled')).flatMap(element => {
      let parent: HTMLElement | null = element; let background = 'rgb(255,255,255)';
      while (parent) { const color = getComputedStyle(parent).backgroundColor; if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') { background = color; break; } parent = parent.parentElement; }
      const a = lum(getComputedStyle(element).color), b = lum(background), ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
      return ratio >= 4.5 ? [] : [`${element.textContent}: ${ratio}`];
    });
  }); expect(contrast).toEqual([]);
  page.on('dialog', dialog => dialog.dismiss());
});
