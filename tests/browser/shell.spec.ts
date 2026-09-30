import { test, expect } from '@playwright/test';

for (const width of [1366, 1024, 768, 390]) {
  test(`shell at ${width}px has local fonts, correct typography and no overflow`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 768 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('status')).toHaveText('Local service connected');
    await expect(page.getByText('TEST / TRAINING', { exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('h1').evaluate(el => getComputedStyle(el).fontWeight)).toBe('400');
    expect(await page.locator('h2').first().evaluate(el => getComputedStyle(el).fontSize)).toBe('16px');
    expect(await page.evaluate(() => document.fonts.check('14px Inter') && document.fonts.check('30px "Playfair Display"'))).toBe(true);
    await page.screenshot({ path: info.outputPath(`shell-${width}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Review setup notes' }).click();
    await expect(page.getByRole('heading', { name: 'Your opening checklist.' })).toBeFocused();
    await expect(page.getByText('Cash and manually verified UPI selected', { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}
test('keyboard navigation, drawer Escape, touch targets and reduced motion', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to workspace' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Overview', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  await expect(page.getByRole('navigation')).toBeHidden();
  for (const b of await page.getByRole('button').all()) {
    if (await b.isVisible()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.getByRole('button', { name: 'Menu', exact: true }).evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
  await page.screenshot({ path: info.outputPath('keyboard-focus.png'), fullPage: true });
});
test('disconnected health is not presented as current and reconnect recovers', async ({ page, context }, info) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Local service connected');
  await context.setOffline(true);
  await expect(page.getByRole('status')).toContainText('Disconnected');
  await expect(page.locator('.health-card').getByText('Healthy', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('disconnected.png'), fullPage: true });
  await context.setOffline(false);
  await expect(page.getByRole('status')).toHaveText('Local service connected', { timeout: 15000 });
});
test('initial loading and unavailable service retain an honest empty state', async ({ page }, info) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/health', async route => { await gate; await route.abort(); });
  await page.route('**/socket.io/**', async route => { await gate; await route.abort(); });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Connecting');
  await page.screenshot({ path: info.outputPath('loading.png'), fullPage: true });
  release();
  await expect(page.getByRole('status')).toContainText('unavailable');
  await expect(page.locator('.health-card').getByText('Unknown', { exact: true })).toHaveCount(6);
  await page.screenshot({ path: info.outputPath('unavailable.png'), fullPage: true });
});
test('200-percent-equivalent reflow and rendered text contrast', async ({ page }, info) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Local service connected');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const failures = await page.evaluate(() => {
    const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const luminance = (s: string) => rgb(s).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    return Array.from(document.querySelectorAll<HTMLElement>('p,h1,h2,h3,button,.ab-badge,.connection')).filter(el => el.offsetWidth && el.offsetHeight).flatMap(el => {
      let parent: HTMLElement | null = el;
      let background = 'rgb(255, 255, 255)';
      while (parent) { const color = getComputedStyle(parent).backgroundColor; if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') { background = color; break; } parent = parent.parentElement; }
      const fg = luminance(getComputedStyle(el).color), bg = luminance(background);
      const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
      return ratio >= 4.5 ? [] : [el.textContent + ': ' + ratio];
    });
  });
  expect(failures).toEqual([]);
  await page.screenshot({ path: info.outputPath('reflow-200-percent-equivalent.png'), fullPage: true });
});
