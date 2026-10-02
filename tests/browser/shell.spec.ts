import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';

function ownerCredential() {
  return (JSON.parse(readFileSync(resolve('data/browser-checks/credentials.json'), 'utf8')) as { ownerCredential: string }).ownerCredential;
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function signInOwner(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Identify your account.' })).toBeVisible();
  await page.getByRole('button', { name: 'Owner password' }).click();
  await page.getByLabel('Staff ID').fill('test.owner');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Owner password', { exact: true }).fill(ownerCredential());
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
}

async function signInStaff(page: Page, loginId = 'test.counter', pin = '246810') {
  await page.goto('/');
  await page.getByLabel('Staff ID').fill(loginId);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Staff PIN', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 768, height: 768 }, { width: 390, height: 844 }]) {
  test(`access and workspace at ${viewport.width}px use local fonts and do not overflow`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('.connection')).toHaveText('Local service connected');
    await expect(page.getByText('Development access only', { exact: true })).toBeVisible();
    await expect(page.getByText('Owner recovery verification, final permissions and activation checks remain deferred until handover.')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectNoOverflow(page);
    expect(await page.locator('.auth-title').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Playfair Display');
    expect(await page.evaluate(() => document.fonts.check('14px Inter') && document.fonts.check('30px "Playfair Display"'))).toBe(true);
    await page.screenshot({ path: info.outputPath(`sign-in-${viewport.width}.png`), fullPage: true });

    await page.getByRole('button', { name: 'Owner password' }).click();
    await page.getByLabel('Staff ID').fill('test.owner');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('Owner password', { exact: true }).fill(ownerCredential());
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByText('TEST / TRAINING', { exact: true })).toBeVisible();
    await expect(page.locator('.connection')).toHaveText('Local service connected');
    await expectNoOverflow(page);
    expect(await page.locator('h1').evaluate(el => getComputedStyle(el).fontWeight)).toBe('400');
    await page.screenshot({ path: info.outputPath(`workspace-${viewport.width}.png`), fullPage: true });
    expect(errors).toEqual([]);
    await page.getByRole('button', { name: 'Switch staff' }).click();
    await expect(page.getByRole('heading', { name: 'Identify your account.' })).toBeVisible();
  });
}

test('owner-unavailable setup stays pending without a default credential', async ({ page }, info) => {
  await page.route('**/api/v1/setup/status', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: { ownerConfigured: false, productionActivation: 'pending-owner', defaults: { maxFailures: 5, lockoutMinutes: 15, idleMinutes: 10 } } }),
  }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Owner information is not available yet.' })).toBeVisible();
  await expect(page.getByText('There is no shared default owner or developer backdoor.', { exact: false })).toBeVisible();
  await expect(page.getByText('Production access remains disabled')).toBeVisible();
  await page.getByRole('button', { name: 'Open local owner setup' }).click();
  await expect(page.getByLabel('Owner display name')).toHaveValue('');
  await expect(page.getByLabel('Owner password', { exact: true })).toHaveValue('');
  await expectNoOverflow(page);
  await page.screenshot({ path: info.outputPath('owner-setup-pending.png'), fullPage: true });
});

test('lock, failed unlock, recovery guidance and successful unlock are explicit', async ({ page }, info) => {
  await signInOwner(page);
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, TEST Owner.' })).toBeVisible();
  await page.getByLabel('Owner password', { exact: true }).fill('wrong-credential');
  await page.getByRole('button', { name: 'Unlock workspace' }).click();
  await expect(page.getByRole('alert')).toContainText('not accepted');
  await page.getByText('Access and recovery help').click();
  await expect(page.getByText('Forgotten owner access is not reset from this screen.', { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath('locked-recovery.png'), fullPage: true });
  await page.getByLabel('Owner password', { exact: true }).fill(ownerCredential());
  await page.getByRole('button', { name: 'Unlock workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch staff' }).click();
});

test('owner can manage a synthetic staff lifecycle and switch to the reset identity', async ({ page }, info) => {
  await signInOwner(page);
  await page.getByRole('button', { name: 'Staff access', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Individual staff accounts' })).toBeVisible();
  await expect(page.locator('.staff-card')).toHaveCount(3);
  await page.getByRole('button', { name: 'Add staff account' }).click();
  await page.getByLabel('Display name').fill('TEST Browser Staff');
  await page.getByLabel('Staff ID').fill('test.browser-staff');
  await page.getByLabel('Role').selectOption('operator');
  await page.getByLabel('Initial staff PIN').fill('357924');
  await page.getByLabel('Confirm initial PIN').fill('357924');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('.result-banner')).toContainText('now has an identified operator account');

  let card = page.locator('.staff-card').filter({ hasText: 'TEST Browser Staff' });
  await card.getByRole('button', { name: 'Disable' }).click();
  await page.getByLabel('Reason for audit record').fill('TEST browser lifecycle check');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await expect(page.locator('.result-banner')).toContainText('was disabled');
  card = page.locator('.staff-card').filter({ hasText: 'TEST Browser Staff' });
  await card.getByRole('button', { name: 'Enable' }).click();
  await page.getByLabel('Reason for audit record').fill('TEST browser lifecycle check');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await expect(page.locator('.result-banner')).toContainText('was enabled');
  card = page.locator('.staff-card').filter({ hasText: 'TEST Browser Staff' });
  await card.getByRole('button', { name: 'Reset PIN' }).click();
  await page.getByLabel('New PIN', { exact: true }).fill('468135');
  await page.getByLabel('Confirm new PIN').fill('468135');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await expect(page.locator('.result-banner')).toContainText('PIN was reset');
  await expect(page.locator('.result-banner')).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('staff-access.png'), fullPage: true });

  await page.getByRole('button', { name: 'Switch staff' }).click();
  await expect(page.getByRole('heading', { name: 'Identify your account.' })).toBeVisible();
  await page.getByLabel('Staff ID').fill('test.browser-staff');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Staff PIN', { exact: true }).fill('468135');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByLabel('Current staff session')).toContainText('TEST Browser Staff');
  await expect(page.getByRole('button', { name: 'Staff access', exact: true })).toHaveCount(0);
});

test('socket handshake accepts the configured origin and rejects another origin', async ({ request }) => {
  const rejected = await request.get('/socket.io/?EIO=4&transport=polling&t=bad-origin', {
    headers: { Origin: 'http://127.0.0.1:65530' },
  });
  expect(rejected.status()).toBe(403);
  const allowed = await request.get('/socket.io/?EIO=4&transport=polling&t=allowed-origin', {
    headers: { Origin: 'http://127.0.0.1:14311' },
  });
  expect(allowed.status()).toBe(200);
  expect((await allowed.text()).startsWith('0')).toBe(true);
});

test('revoking another staff session removes its protected workspace through the socket boundary', async ({ browser }) => {
  const ownerContext = await browser.newContext();
  const staffContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const staffPage = await staffContext.newPage();
  try {
    await signInOwner(ownerPage);
    await signInStaff(staffPage);
    await ownerPage.getByRole('button', { name: 'Staff access', exact: true }).click();
    const counter = ownerPage.locator('.staff-card').filter({ hasText: 'TEST Counter' });
    await counter.getByRole('button', { name: 'Revoke sessions' }).click();
    await ownerPage.getByLabel('Reason for audit record').fill('TEST browser lost-device check');
    await ownerPage.getByRole('button', { name: 'Confirm action' }).click();
    await expect(ownerPage.locator('.result-banner')).toContainText('other active sessions were revoked');
    await expect(staffPage.getByRole('heading', { name: 'Identify your account.' })).toBeVisible({ timeout: 15_000 });
  } finally {
    await ownerContext.close();
    await staffContext.close();
  }
});

test('keyboard navigation, drawer Escape, touch targets and reduced motion', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signInOwner(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Preparing for first service.' })).toBeFocused();
  const skipLink = page.getByRole('link', { name: 'Skip to workspace' });
  await skipLink.focus();
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Overview', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
  for (const button of await page.getByRole('button').all()) {
    if (await button.isVisible()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.getByRole('button', { name: 'Menu', exact: true }).evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
  await page.screenshot({ path: info.outputPath('keyboard-focus.png'), fullPage: true });
});

test('disconnected health is not presented as current and reconnect recovers', async ({ page, context }, info) => {
  await signInOwner(page);
  await expect(page.locator('.connection')).toHaveText('Local service connected');
  await context.setOffline(true);
  await expect(page.locator('.connection')).toContainText('Disconnected');
  await expect(page.locator('.health-card').getByText('Healthy', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('disconnected.png'), fullPage: true });
  await context.setOffline(false);
  await expect(page.locator('.connection')).toHaveText('Local service connected', { timeout: 15_000 });
});

test('initial access loading and unavailable service remain honest', async ({ page }, info) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/setup/status', async route => { await gate; await route.abort(); });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Checking local access');
  await page.screenshot({ path: info.outputPath('loading.png'), fullPage: true });
  release();
  await expect(page.getByRole('heading', { name: 'The local service did not respond.' })).toBeVisible();
  await expect(page.getByText('No credentials were submitted.', { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath('unavailable.png'), fullPage: true });
});

test('200-percent-equivalent reflow and rendered text contrast', async ({ page }, info) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await signInOwner(page);
  await expectNoOverflow(page);
  const failures = await page.evaluate(() => {
    const rgb = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const luminance = (value: string) => rgb(value).map(number => {
      const channel = number / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    }).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
    return Array.from(document.querySelectorAll<HTMLElement>('p,h1,h2,h3,button,.ab-badge,.connection')).filter(element => element.offsetWidth && element.offsetHeight && !element.matches(':disabled')).flatMap(element => {
      let parent: HTMLElement | null = element;
      let background = 'rgb(255, 255, 255)';
      while (parent) {
        const color = getComputedStyle(parent).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') { background = color; break; }
        parent = parent.parentElement;
      }
      const foreground = luminance(getComputedStyle(element).color), behind = luminance(background);
      const ratio = (Math.max(foreground, behind) + .05) / (Math.min(foreground, behind) + .05);
      return ratio >= 4.5 ? [] : [`${element.textContent?.trim()}: ${ratio.toFixed(2)}`];
    });
  });
  expect(failures).toEqual([]);
  await page.screenshot({ path: info.outputPath('reflow-200-percent-equivalent.png'), fullPage: true });
});
