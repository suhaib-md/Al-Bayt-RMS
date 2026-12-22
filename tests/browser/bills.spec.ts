import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OrderResult } from '../../src/shared/order-contracts';
import type { InvoiceList } from '../../src/shared/billing-contracts';

const origin = 'http://127.0.0.1:14319';
const credential = () => JSON.parse(readFileSync(resolve('data/browser-checks/bills-credentials.json'), 'utf8')).ownerCredential as string;
const number = /TEST\/\d{4}\/\d{6}/;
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
async function invoices(page: Page): Promise<InvoiceList> { return (await (await page.request.get('/api/v1/billing/invoices')).json()).data; }
async function openOrder(page: Page, reference: string) {
  await nav(page, 'POS'); await expect(page.getByRole('button', { name: 'Saved orders', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Saved orders', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: new RegExp('^' + reference + ' ·') }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  // Opening a saved order switches a narrow screen to the order summary by itself; wide screens never show the toggle.
  await expect(page.getByRole('button', { name: /^Order summary ·/ })).toBeHidden();
}
async function previewBill(page: Page) { await page.getByRole('button', { name: 'Preview bill', exact: true }).click(); const modal = page.getByRole('dialog', { name: 'Review bill' }); await expect(modal.getByText(/^Draft bill · not an invoice/)).toBeVisible(); return modal; }
async function noOverflow(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
async function contrast(scope: Locator) {
  const bad = await scope.evaluate(root => {
    const lum = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
    return [...root.querySelectorAll<HTMLElement>('p,h2,h3,strong,button,.ab-badge,td,th,dt,dd,label,legend,pre')].filter(e => e.getClientRects().length && e.offsetHeight).flatMap(e => { let p: HTMLElement | null = e, bg = 'rgb(255,255,255)'; while (p) { const c = getComputedStyle(p).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; } p = p.parentElement; } const a = lum(getComputedStyle(e).color), b = lum(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5 ? [e.textContent] : []; });
  });
  expect(bad).toEqual([]);
}
async function targets(scope: Locator) { for (const control of await scope.locator('button,select,input').all()) { const box = await control.boundingBox(); if (!box) continue; const [html, checkbox] = await control.evaluate(e => [e.outerHTML.slice(0, 120), (e as HTMLInputElement).type === 'checkbox'] as const); expect(box.height, html).toBeGreaterThanOrEqual(checkbox ? 24 : 44); } }

for (const width of [1366, 1024, 768, 390, 683]) test(`bill review, issue and Bills at ${width}px keep focus, touch, contrast, overflow and reduced motion`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page); const order = await create(page); await openOrder(page, order.reference);
  const modal = await previewBill(page);
  await expect(modal.getByRole('table')).toContainText('TEST Chicken Biryani / Full'); await expect(modal.getByRole('table')).toContainText('+ Extra egg');
  await expect(modal.locator('.bill-totals')).toContainText('TEST CGST 2.50%'); await expect(modal.locator('.bill-total')).toHaveText(/TotalINR 430\.50/);
  await expect(modal).toBeFocused(); expect(await modal.evaluate(e => e.scrollTop)).toBe(0);
  await page.screenshot({ path: info.outputPath(`bill-review-${width}.png`), fullPage: false });
  await noOverflow(page); await contrast(modal); await targets(modal);
  const box = await modal.boundingBox(); expect(box!.width).toBeLessThanOrEqual(width - 32 + 1);
  await modal.getByRole('button', { name: 'Recalculate bill', exact: true }).focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await expect(modal.getByRole('button', { name: 'Recalculate bill', exact: true })).toBeFocused(); expect(await modal.getByRole('button', { name: 'Recalculate bill', exact: true }).evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
  await modal.getByLabel('I reviewed this bill. Issuing uses the next invoice number and cannot be undone or edited.').check();
  await page.screenshot({ path: info.outputPath(`bill-review-actions-${width}.png`), fullPage: false });
  await modal.getByRole('button', { name: 'Issue invoice', exact: true }).click();
  await expect(modal).toHaveCount(0); await expect(page.getByText(/^Issued TEST\/\d{4}\/\d{6} · INR 430\.50\. Payment is still due\. Receipt queued; paper status unknown\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview bill', exact: true })).toBeDisabled(); await expect(page.getByRole('list', { name: 'Invoices on this order' })).toContainText('INR 430.50 due'); await expect(page.getByRole('button', { name: 'Payment', exact: true })).toBeEnabled();
  await nav(page, 'Bills'); await expect(page.getByRole('heading', { name: 'Issued bills.' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: order.reference }); await expect(row).toContainText(number); await expect(row).toContainText('INR 430.50'); await expect(row).toContainText('Unpaid');
  await noOverflow(page); await contrast(page.locator('.bills-screen')); await targets(page.locator('.bills-screen'));
  if (width >= 768) { const amount = await row.locator('td.num').evaluate(e => getComputedStyle(e).textAlign); expect(amount).toBe('right'); }
  await row.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath(`bills-${width}.png`), fullPage: false });
  const view = row.getByRole('button', { name: /^View invoice / }); await view.click();
  const detail = page.getByRole('dialog', { name: /^Invoice TEST\// });
  await expect(detail.getByLabel(/as issued$/)).toContainText('INVOICE'); await expect(detail.getByLabel(/as issued$/)).not.toContainText('DUPLICATE'); await expect(detail.getByLabel(/as issued$/)).not.toContainText('9999999999');
  await expect(detail.getByText('Original · ', { exact: false })).toBeVisible();
  await expect(detail).toBeFocused(); await page.screenshot({ path: info.outputPath(`invoice-detail-${width}.png`), fullPage: false });
  await noOverflow(page); await contrast(detail); await targets(detail);
  await page.keyboard.press('Escape'); await expect(detail).toHaveCount(0); await expect(view).toBeFocused();
});

test('a discount above the limit needs owner approval before issue, and a draft prints without using a number', async ({ page }, info) => {
  await signIn(page, 'counter'); const order = await create(page); await openOrder(page, order.reference);
  const before = (await invoices(page)).invoices.length, modal = await previewBill(page);
  await modal.getByLabel('Discount type', { exact: true }).selectOption('fixed'); await modal.getByLabel('Discount amount (INR)', { exact: true }).fill('60'); await modal.getByLabel('Discount reason', { exact: true }).fill('TEST service delay');
  await expect(modal.getByText('You changed the discount or split. Recalculate before printing or issuing.', { exact: true })).toBeVisible();
  await expect(modal.getByRole('button', { name: 'Issue invoice', exact: true })).toBeDisabled();
  await modal.getByRole('button', { name: 'Recalculate bill', exact: true }).click();
  await expect(modal.locator('.bill-totals')).toContainText('Discount · TEST service delay'); await expect(modal.locator('.bill-total')).toHaveText(/INR 367\.50/);
  await expect(modal.getByRole('group', { name: 'Owner approval for this discount' })).toBeVisible();
  await modal.getByRole('button', { name: 'Print draft bill', exact: true }).click();
  await expect(modal.getByText(/^Draft bill queued for the counter printer: DRAFT\/.+\/1\. No invoice number was used\./)).toBeVisible();
  expect((await invoices(page)).invoices.length).toBe(before);
  await modal.getByLabel(/^I reviewed this bill/).check(); await expect(modal.getByRole('button', { name: 'Issue invoice', exact: true })).toBeDisabled();
  await modal.getByLabel('Approving owner staff ID', { exact: true }).fill('test.owner'); await modal.getByLabel('Approving owner password', { exact: true }).fill(credential());
  await page.screenshot({ path: info.outputPath('bill-discount-approval.png'), fullPage: false });
  await modal.getByRole('button', { name: 'Issue invoice', exact: true }).click(); await expect(modal).toHaveCount(0);
  await expect(page.getByText(/^Issued TEST\/\d{4}\/\d{6} · INR 367\.50\./)).toBeVisible();
  expect((await invoices(page)).invoices.length).toBe(before + 1);
});

test('a split by item issues one invoice per bill after every quantity is placed', async ({ page }, info) => {
  await signIn(page); const order = await create(page, 3); await openOrder(page, order.reference);
  const modal = await previewBill(page);
  await modal.getByLabel('Split this bill by item quantity').check();
  const line = modal.getByRole('group', { name: /^TEST Chicken Biryani \/ Full · 3 items/ });
  await expect(line.getByText('All placed', { exact: true })).toBeVisible();
  await line.getByLabel('Bill 1', { exact: true }).fill('1'); await expect(line.getByText('2 not placed', { exact: true })).toBeVisible();
  await modal.getByRole('button', { name: 'Recalculate bill', exact: true }).click(); await expect(modal.getByRole('alert')).toHaveText('Place every quantity on exactly one bill before recalculating.');
  await line.getByLabel('Bill 2', { exact: true }).fill('2'); await expect(line.getByText('All placed', { exact: true })).toBeVisible();
  await modal.getByRole('button', { name: 'Recalculate bill', exact: true }).click();
  await expect(modal.getByRole('region', { name: 'Bill 1 of 2' })).toBeVisible(); await expect(modal.getByRole('region', { name: 'Bill 2 of 2' })).toBeVisible();
  await expect(modal.locator('.bill-split-total')).toContainText('INR 645.76 · whole bill INR 645.76');
  await modal.evaluate(e => { e.scrollTop = 0; }); await page.screenshot({ path: info.outputPath('bill-split.png'), fullPage: false });
  await modal.getByLabel(/^I reviewed this bill/).check(); await modal.getByRole('button', { name: 'Issue 2 invoices', exact: true }).click();
  await expect(modal).toHaveCount(0); await expect(page.getByText(/^Issued TEST\/\d{4}\/\d{6} · INR 215\.26; TEST\/\d{4}\/\d{6} · INR 430\.50\./)).toBeVisible();
  await nav(page, 'Bills'); await expect(page.getByRole('row').filter({ hasText: order.reference })).toHaveCount(2);
  await expect(page.getByRole('row').filter({ hasText: 'Bill 2 of 2' }).first()).toBeVisible();
});

test('a lost issue acknowledgement is recovered from the original request without a second invoice', async ({ page }, info) => {
  await signIn(page); const order = await create(page); await openOrder(page, order.reference); const before = (await invoices(page)).invoices.length;
  const keys: (string | undefined)[] = [];
  await page.route('**/api/v1/billing/issue', async route => { keys.push(route.request().headers()['idempotency-key']); if (keys.length === 1) { expect((await route.fetch()).status()).toBe(201); await route.abort(); } else await route.continue(); });
  const modal = await previewBill(page); await modal.getByLabel(/^I reviewed this bill/).check(); await modal.getByRole('button', { name: 'Issue invoice', exact: true }).click();
  await expect(modal.getByRole('alert')).toHaveText(/^Invoice issue not confirmed\. The original request is held unchanged\./);
  await expect(modal.getByRole('button', { name: 'Issue invoice', exact: true })).toBeDisabled();
  // Staff press Issue at the bottom of a long dialog, so the explanation and the retry must come into view.
  await expect(modal.getByRole('alert')).toBeFocused(); await expect(modal.getByRole('alert')).toBeInViewport({ ratio: 1 }); await expect(modal.getByRole('button', { name: 'Retry same issue', exact: true })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('bill-unconfirmed.png'), fullPage: false });
  await modal.getByRole('button', { name: 'Retry same issue', exact: true }).click();
  await expect(modal).toHaveCount(0); await expect(page.getByText(/^Issued TEST\/\d{4}\/\d{6} · INR 430\.50\./)).toBeVisible();
  expect(keys.length).toBe(2); expect(keys[1]).toBe(keys[0]);
  expect((await invoices(page)).invoices.length).toBe(before + 1);
});

test('a duplicate reprints the stored invoice with its number, marked DUPLICATE, after a reason and confirmation', async ({ page }, info) => {
  await signIn(page, 'counter'); const order = await create(page); await openOrder(page, order.reference);
  const modal = await previewBill(page); await modal.getByLabel('Invoice type', { exact: true }).selectOption('business');
  await modal.getByLabel('Customer legal name', { exact: true }).fill('TEST Traders Pvt'); await modal.getByLabel('Customer address', { exact: true }).fill('TEST 9 Port Road, Kochi'); await modal.getByLabel('Customer registration number (GSTIN)', { exact: true }).fill('32abcde1234f1z5');
  await expect(modal.getByLabel('Customer registration number (GSTIN)', { exact: true })).toHaveValue('32ABCDE1234F1Z5');
  await modal.getByLabel(/^I reviewed this bill/).check(); await modal.getByRole('button', { name: 'Issue invoice', exact: true }).click(); await expect(modal).toHaveCount(0);
  await nav(page, 'Bills'); await page.getByLabel('Invoice number or order reference', { exact: true }).fill(order.reference); await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByText(/^1 invoice shown · filtered by/)).toBeVisible(); const row = page.getByRole('row').filter({ hasText: order.reference }); await expect(row).toContainText('Business customer');
  await row.getByRole('button', { name: /^View invoice / }).click(); const detail = page.getByRole('dialog', { name: /^Invoice TEST\// });
  await expect(detail.getByLabel(/as issued$/)).toContainText('Bill to: TEST Traders Pvt'); await expect(detail.getByLabel(/as issued$/)).toContainText('GSTIN: 32ABCDE1234F1Z5');
  await detail.getByText('Duplicate preview', { exact: true }).click(); await expect(detail.getByLabel(/^Duplicate of invoice/)).toContainText('*** DUPLICATE - NOT A NEW SALE ***');
  await expect(detail.getByRole('button', { name: 'Print duplicate', exact: true })).toBeDisabled();
  await detail.getByLabel('Reason for the duplicate', { exact: true }).fill('TEST customer asked for a copy'); await detail.getByLabel('Print one copy marked DUPLICATE on the counter printer.').check();
  await page.screenshot({ path: info.outputPath('invoice-duplicate.png'), fullPage: false });
  await detail.getByRole('button', { name: 'Print duplicate', exact: true }).click();
  await expect(detail.getByText(/^Duplicate of TEST\/\d{4}\/\d{6} queued for the counter printer\./)).toBeVisible(); await expect(detail.getByText(/^Duplicate · /)).toBeVisible();
  expect((await invoices(page)).invoices.filter(invoice => invoice.orderReference === order.reference)).toHaveLength(1);
});

test('Bills shows truthful loading, error, empty-filter and disconnected states; kitchen staff cannot open it', async ({ page, context, browser }, info) => {
  await signIn(page); let release!: () => void; const gate = new Promise<void>(r => { release = r; });
  await page.route('**/api/v1/billing/invoices?*', async route => { await gate; await route.abort(); });
  await page.route('**/api/v1/billing/invoices', async route => { await gate; await route.abort(); });
  await nav(page, 'Bills'); await expect(page.getByText('Loading invoices…', { exact: true })).toBeVisible(); await page.screenshot({ path: info.outputPath('bills-loading.png'), fullPage: false });
  release(); await expect(page.getByRole('alert')).toHaveText('The local service could not confirm this action. Reconnect and review.'); await page.screenshot({ path: info.outputPath('bills-error.png'), fullPage: false });
  await page.unroute('**/api/v1/billing/invoices?*'); await page.unroute('**/api/v1/billing/invoices');
  await page.getByLabel('Invoice number or order reference', { exact: true }).fill('NOTHING-LIKE-THIS'); await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByText('No invoices match these filters.', { exact: true })).toBeVisible(); await page.screenshot({ path: info.outputPath('bills-empty-filter.png'), fullPage: false });
  await page.locator('.empty-panel').getByRole('button', { name: 'Clear filters', exact: true }).click(); await expect(page.getByText(/invoices? shown · newest first/)).toBeVisible();
  await context.setOffline(true); await expect(page.getByText('Disconnected. The list may be out of date and duplicates cannot be queued. Reconnect and reload.', { exact: true })).toBeVisible({ timeout: 20000 });
  await page.screenshot({ path: info.outputPath('bills-disconnected.png'), fullPage: false }); await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Reload invoices', exact: true })).toBeEnabled({ timeout: 20000 });
  const other = await browser.newContext({ baseURL: origin }); try { const kitchen = await other.newPage(); await signIn(kitchen, 'kitchen'); const navigation = kitchen.getByRole('navigation', { name: 'Main navigation' }); if (!await navigation.isVisible()) await kitchen.getByRole('button', { name: 'Menu', exact: true }).click(); await expect(navigation.getByRole('button', { name: /^Bills/ })).toBeDisabled(); expect((await kitchen.request.get('/api/v1/billing/invoices')).status()).toBe(403); } finally { await other.close(); }
});

test('Settings › Tax shows the TEST invoice numbering that issue depends on', async ({ page }) => {
  await signIn(page); await nav(page, 'Settings'); await page.getByRole('button', { name: 'Tax', exact: true }).click();
  await expect(page.getByLabel('Invoice series prefix', { exact: true })).toHaveValue('TEST'); await expect(page.getByLabel('First invoice number each year', { exact: true })).toHaveValue('1'); await expect(page.getByLabel('Financial year starts in', { exact: true })).toHaveValue('4');
});
