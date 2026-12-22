import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OrderResult } from '../../src/shared/order-contracts';
import type { BillingPreview, BillingResult } from '../../src/shared/billing-contracts';
import type { InvoicePayments } from '../../src/shared/payment-contracts';

const origin = 'http://127.0.0.1:14320';
const credential = () => JSON.parse(readFileSync(resolve('data/browser-checks/payments-credentials.json'), 'utf8')).ownerCredential as string;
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
async function openOrder(page: Page, reference: string) {
  await nav(page, 'POS'); await expect(page.getByRole('button', { name: 'Saved orders', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Saved orders', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: new RegExp('^' + reference + ' ·') }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  // Opening a saved order switches a narrow screen to the order summary by itself; wide screens never show the toggle.
  await expect(page.getByRole('button', { name: /^Order summary ·/ })).toBeHidden();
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

type Invoice = { id: string; number: string; reference: string };
async function post<T>(page: Page, path: string, data: unknown) { const response = await page.request.post('/api/v1/' + path, { headers: { 'X-CSRF-Token': await csrf(page), 'Idempotency-Key': crypto.randomUUID(), Origin: origin }, data }); expect(response.ok(), await response.text()).toBe(true); return (await response.json()).data as T; }
/** Issues an invoice of INR 430.50 for a new TEST takeaway order. */
async function issue(page: Page): Promise<Invoice> {
  const order = await create(page), p = await post<BillingPreview>(page, 'billing/preview', { orderId: order.orderId, expectedVersion: order.version, discount: null });
  const result = await post<Extract<BillingResult, { kind: 'issued' }>>(page, 'billing/issue', { payload: { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: { type: 'standard', customerName: null }, print: false, confirmed: true }, approvalToken: null });
  return { ...result.invoices[0], reference: order.reference };
}
async function payments(page: Page, id: string): Promise<InvoicePayments> { return (await (await page.request.get('/api/v1/payments/invoice/' + id)).json()).data; }
async function takePayment(page: Page, invoice: Invoice) {
  await nav(page, 'Bills'); await page.getByLabel('Invoice number or order reference').fill(invoice.number); await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await page.getByRole('button', { name: `Take payment for ${invoice.number}` }).click(); return dialog(page, invoice);
}
async function dialog(page: Page, invoice: Invoice) { const modal = page.getByRole('dialog', { name: `Payment for ${invoice.number}` }); await expect(modal.locator('.bill-due')).toBeVisible(); return modal; }
async function approve(scope: Locator) { await scope.getByLabel('Approving owner staff ID').fill('test.owner'); await scope.getByLabel('Approving owner password').fill(credential()); }
async function look(page: Page, modal: Locator) { await noOverflow(page); await contrast(modal); await targets(modal); expect(await modal.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); }

for (const width of [1366, 1024, 768, 390, 683]) test(`payment dialog and Payments to check at ${width}px keep focus, touch, contrast, overflow and reduced motion`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page); const invoice = await issue(page); await openOrder(page, invoice.reference);
  await page.getByRole('button', { name: 'Payment', exact: true }).click(); const modal = await dialog(page, invoice);
  await expect(modal).toBeFocused(); await expect(modal.locator('.bill-due')).toHaveText(/Amount dueINR 430\.50Unpaid/); expect(await modal.locator('.bill-due strong').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(24);
  await look(page, modal); await page.screenshot({ path: info.outputPath(`payment-open-${width}.png`) });
  await modal.getByLabel('Amount to pay now (INR)').fill('230.50'); await modal.getByLabel('Cash given by the customer (INR)').fill('200');
  await expect(modal.getByText('INR 30.50 short. Collect the rest or lower the amount.')).toBeVisible(); await expect(modal.getByRole('button', { name: 'Confirm INR 230.50 cash' })).toBeDisabled();
  await modal.getByLabel('Cash given by the customer (INR)').fill('500'); await expect(modal.locator('.payment-due')).toHaveText(/Change to giveINR 269\.50/); await modal.getByLabel('I have the cash in hand.').check();
  await modal.getByRole('button', { name: 'Confirm INR 230.50 cash' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath(`payment-cash-${width}.png`) });
  await modal.getByRole('button', { name: 'Confirm INR 230.50 cash' }).click();
  await expect(modal.getByText('Give change INR 269.50')).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/INR 200\.00Part paid/);
  await modal.getByRole('button', { name: 'UPI', exact: true }).click(); await modal.getByLabel('UPI reference (optional now)').fill(`TESTUTR${width}`); await modal.getByRole('button', { name: 'Record INR 200.00 UPI as awaiting verification' }).click();
  const waiting = modal.getByText('It is not counted as paid yet.', { exact: false }); await expect(waiting).toBeVisible(); await expect(waiting).toHaveClass('ab-banner'); // never the success style
  await expect(modal.getByText('The rest of this invoice is awaiting UPI verification.', { exact: false })).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/INR 200\.00Part paid/); await look(page, modal); await modal.evaluate(e => { e.scrollTop = 0; }); await page.screenshot({ path: info.outputPath(`payment-pending-${width}.png`) });
  await page.keyboard.press('Escape'); await expect(modal).toHaveCount(0); await expect(page.getByText('A UPI payment is awaiting verification.', { exact: true })).toBeVisible();
  await nav(page, 'Bills'); await page.getByRole('button', { name: 'Payments to check', exact: true }).click(); const review = page.getByRole('region', { name: 'Payments to check' });
  await expect(review.getByRole('region', { name: 'Takings for the open business day' })).toContainText('Cash confirmed'); const check = review.getByRole('button', { name: `Check payment on ${invoice.number}` }); await expect(check).toBeVisible();
  await look(page, review); await page.screenshot({ path: info.outputPath(`payments-to-check-${width}.png`) });
  await check.click(); const again = await dialog(page, invoice); await again.getByRole('button', { name: 'Verify receipt', exact: true }).click(); await expect(again.getByText('Verify this UPI payment')).toBeFocused();
  await expect(again.getByRole('button', { name: 'Confirm receipt', exact: true })).toBeDisabled(); await again.getByLabel('Where did you see the money arrive?').selectOption('merchant-app'); await again.getByLabel('I saw INR 200.00 arrive in the restaurant’s account.').check(); await look(page, again); await page.screenshot({ path: info.outputPath(`payment-verify-${width}.png`) });
  await again.getByRole('button', { name: 'Confirm receipt', exact: true }).click(); await expect(again.locator('.bill-due')).toHaveText(/INR 0\.00Paid/); await expect(again.getByText('This invoice is fully paid. Items added later go on a new bill.')).toBeVisible(); await expect(again.getByRole('region', { name: 'Order completion' })).toContainText('Kitchen work is not finished.');
  await again.getByRole('button', { name: 'Close payment', exact: true }).click(); await page.getByRole('button', { name: 'Invoices', exact: true }).click(); const row = page.getByRole('row').filter({ hasText: invoice.number }); await expect(row).toContainText('Paid'); await expect(row.getByRole('button', { name: /^Take payment/ })).toHaveCount(0); await row.scrollIntoViewIfNeeded(); await noOverflow(page); await page.screenshot({ path: info.outputPath(`bills-paid-${width}.png`) });
});

test('three people share a bill in cash and UPI, and the shares add up exactly', async ({ page }, info) => {
  await signIn(page); const invoice = await issue(page), modal = await takePayment(page, invoice);
  await modal.getByLabel('People still paying equal shares').fill('4'); await expect(modal.getByText('Shares: 2 × INR 107.63, then 2 × INR 107.62.')).toBeVisible(); await expect(modal.getByLabel('Amount to pay now (INR)')).toHaveValue('107.63'); await page.screenshot({ path: info.outputPath('payment-shares.png') });
  for (const [index, share] of ['107.63', '107.63', '107.62', '107.62'].entries()) {
    await expect(modal.getByLabel('Amount to pay now (INR)')).toHaveValue(share);
    if (index === 1) { await modal.getByRole('button', { name: 'UPI', exact: true }).click(); await modal.getByRole('button', { name: `Record INR ${share} UPI as awaiting verification` }).click(); await expect(modal.getByText('Awaiting verification', { exact: true })).toBeVisible(); await modal.getByRole('button', { name: 'Cash', exact: true }).click(); continue; }
    await modal.getByRole('button', { name: 'Exact amount given', exact: true }).click(); await modal.getByLabel('I have the cash in hand.').check(); await modal.getByRole('button', { name: `Confirm INR ${share} cash` }).click(); await expect(modal.getByText(`Cash received: INR ${share}.`, { exact: false })).toBeVisible();
  }
  await expect(modal.locator('.bill-due')).toHaveText(/INR 107\.63Part paid/); await expect(modal.getByText('The rest of this invoice is awaiting UPI verification.', { exact: false })).toBeVisible();
  const view = await payments(page, invoice.id); expect([view.confirmedPaise, view.pendingPaise, view.availablePaise]).toEqual([32287, 10763, 0]);
});

test('an operator records UPI but only the owner verifies it; a reused reference needs a reviewed approval', async ({ page, browser }, info) => {
  await signIn(page, 'counter'); const first = await issue(page), second = await issue(page);
  let modal = await takePayment(page, first); await modal.getByRole('button', { name: 'UPI', exact: true }).click(); await modal.getByLabel('UPI reference (optional now)').fill('reuse 001'); await modal.getByRole('button', { name: /^Record INR 430\.50 UPI/ }).click();
  await expect(modal.getByRole('button', { name: 'Verify receipt', exact: true })).toBeDisabled(); await expect(modal.getByText('Only the owner can verify UPI payments under the current settings.')).toBeVisible(); await modal.getByRole('button', { name: 'Close payment', exact: true }).click();
  modal = await takePayment(page, second); await modal.getByRole('button', { name: 'UPI', exact: true }).click(); await modal.getByLabel('UPI reference (optional now)').fill('REUSE001'); await modal.getByRole('button', { name: /^Record INR 430\.50 UPI/ }).click(); await expect(modal.getByText(`Same reference as ${first.number}`, { exact: false })).toBeVisible();
  await modal.getByRole('button', { name: 'Close payment', exact: true }).click(); await page.getByRole('button', { name: 'Payments to check', exact: true }).click(); await expect(page.getByRole('region', { name: 'Takings for the open business day' })).toHaveCount(0);
  const context = await browser.newContext(), owner = await context.newPage(); await signIn(owner); await nav(owner, 'Bills'); await owner.getByRole('button', { name: 'Payments to check', exact: true }).click();
  await expect(owner.getByRole('region', { name: 'Open payment exceptions' })).toContainText('Reference used more than once'); await owner.getByRole('button', { name: `Check payment on ${second.number}` }).click(); const review = await dialog(owner, second);
  await review.getByRole('button', { name: 'Verify receipt', exact: true }).click(); await review.getByLabel('Where did you see the money arrive?').selectOption('bank-app'); await review.getByLabel('I saw INR 430.50 arrive in the restaurant’s account.').check(); await expect(review.getByRole('button', { name: 'Confirm receipt', exact: true })).toBeDisabled();
  await review.getByLabel('How do you know this is a separate payment?').fill('TEST two credits at different times'); await review.getByLabel('Approving owner staff ID').fill('test.owner'); await review.getByLabel('Approving owner password').fill('TEST-wrong'); await review.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await expect(review.getByRole('alert')).toContainText('The approving owner credential was not accepted.'); await approve(review); await owner.screenshot({ path: info.outputPath('payment-reused-reference.png') }); await review.getByRole('button', { name: 'Confirm receipt', exact: true }).click(); await expect(review.locator('.bill-due')).toHaveText(/INR 0\.00Paid/);
  await review.getByRole('button', { name: 'Close payment', exact: true }).click(); await expect(owner.getByRole('region', { name: 'Open payment exceptions' })).not.toContainText(second.number); await context.close();
});

test('a cash payment whose response is lost is held, found again and never posted twice', async ({ page }, info) => {
  await signIn(page); const invoice = await issue(page), modal = await takePayment(page, invoice); let lost = 0;
  await page.route('**/api/v1/payments/cash', async route => { lost++; await route.fetch(); await route.abort('connectionreset'); }, { times: 1 });
  await modal.getByRole('button', { name: 'Exact amount given', exact: true }).click(); await modal.getByLabel('I have the cash in hand.').check(); await modal.getByRole('button', { name: 'Confirm INR 430.50 cash' }).click();
  await expect(modal.getByRole('alert')).toContainText('Not confirmed.'); await expect(modal.getByRole('alert')).toBeFocused(); await expect(modal.getByRole('button', { name: 'Retry same request', exact: true })).toBeVisible(); await expect(modal.getByRole('button', { name: 'Confirm INR 430.50 cash' })).toBeDisabled(); await page.screenshot({ path: info.outputPath('payment-held.png') });
  await modal.getByRole('button', { name: 'Close and keep request held', exact: true }).click(); await page.getByRole('button', { name: 'Payments to check', exact: true }).click(); const review = page.getByRole('region', { name: 'Payments to check' }); await expect(review.getByText(/Unconfirmed request held · cash INR 430\.50/)).toBeVisible();
  await review.getByRole('button', { name: 'Retry same request', exact: true }).click(); await expect(page.getByText(/Unconfirmed request held/)).toHaveCount(0);
  const view = await payments(page, invoice.id); expect(lost).toBe(1); expect(view.payments.length).toBe(1); expect(view.balancePaise).toBe(0);
  const next = await issue(page); await page.getByRole('button', { name: 'Invoices', exact: true }).click(); const other = await takePayment(page, next); await page.route('**/api/v1/payments/upi', route => route.abort('connectionreset'), { times: 1 });
  await other.getByRole('button', { name: 'UPI', exact: true }).click(); await other.getByRole('button', { name: /^Record INR 430\.50 UPI/ }).click(); await other.getByRole('button', { name: 'Check outcome', exact: true }).click(); await expect(other.getByRole('alert')).toContainText('No record was found'); expect((await payments(page, next.id)).payments.length).toBe(0);
  await other.getByRole('button', { name: 'Retry same request', exact: true }).click(); await expect(other.getByText('Awaiting verification', { exact: true })).toBeVisible(); expect((await payments(page, next.id)).payments.length).toBe(1);
});

test('when another device pays first, this one shows the new balance and cannot overpay', async ({ page, browser }) => {
  await signIn(page); const invoice = await issue(page), modal = await takePayment(page, invoice); await modal.getByLabel('Cash given by the customer (INR)').fill('500'); await modal.getByLabel('I have the cash in hand.').check();
  const context = await browser.newContext(), other = await context.newPage(); await signIn(other, 'counter'); await post(other, 'payments/cash', { payload: { invoiceId: invoice.id, expectedPaymentVersion: 0, amountPaise: 40000, tenderedPaise: 40000, received: true }, approvalToken: null }); await context.close();
  await expect(modal.getByText('Payments on this invoice changed on another device. Check the balance before continuing.')).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/INR 30\.50Part paid/); await expect(modal.getByLabel('Amount to pay now (INR)')).toHaveValue('30.50'); await expect(modal.getByLabel('I have the cash in hand.')).not.toBeChecked();
  await modal.getByLabel('Amount to pay now (INR)').fill('30.51'); await expect(modal.getByText('At most INR 30.50 is left to record.')).toBeVisible(); await expect(modal.getByRole('button', { name: 'Confirm cash', exact: true })).toBeDisabled();
});

test('a mistake is corrected with owner approval, and a statement difference is followed to resolution', async ({ page }, info) => {
  await signIn(page); const invoice = await issue(page), modal = await takePayment(page, invoice);
  await modal.getByRole('button', { name: 'Exact amount given', exact: true }).click(); await modal.getByLabel('I have the cash in hand.').check(); await modal.getByRole('button', { name: 'Confirm INR 430.50 cash' }).click();
  await modal.getByRole('button', { name: 'Correct a mistake', exact: true }).click(); await expect(modal.getByText('To give money back to a customer, use Credits and refunds instead.', { exact: false })).toBeVisible(); await modal.getByLabel('What was wrong?').fill('TEST paid by UPI, not cash'); await modal.getByLabel('Correct entry').selectOption('upi'); await modal.getByLabel('UPI reference (optional)').fill('CORRECT1'); await approve(modal); await modal.getByLabel('The entry was a mistake. No money is being given back.').check();
  await look(page, modal); await page.screenshot({ path: info.outputPath('payment-correction.png') }); await modal.getByRole('button', { name: 'Reverse this entry', exact: true }).click();
  await expect(modal.getByText('Reversed: TEST paid by UPI, not cash · approved by', { exact: false })).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/INR 430\.50Unpaid/);
  await modal.getByRole('button', { name: 'Verify receipt', exact: true }).click(); await modal.getByLabel('Where did you see the money arrive?').selectOption('merchant-app'); await modal.getByLabel('I saw INR 430.50 arrive in the restaurant’s account.').check(); await modal.getByRole('button', { name: 'Confirm receipt', exact: true }).click(); await expect(modal.locator('.bill-due')).toHaveText(/INR 0\.00Paid/);
  await modal.getByRole('button', { name: 'Statement differs', exact: true }).click(); await modal.getByLabel('What is different?').selectOption('amount-differs'); await modal.getByLabel('Amount on the statement (INR)').fill('430'); await modal.getByLabel('Details').fill('TEST evening statement'); await modal.getByRole('button', { name: 'Record difference', exact: true }).click();
  await expect(modal.getByRole('region', { name: 'Order completion' })).toContainText('A payment exception is still open.'); await modal.getByRole('button', { name: 'Close payment', exact: true }).click(); await page.getByRole('button', { name: 'Payments to check', exact: true }).click();
  const item = page.getByRole('region', { name: 'Open payment exceptions' }).getByRole('article').filter({ hasText: invoice.number }); await expect(item).toContainText('recorded INR 430.50 · statement INR 430.00'); await item.getByLabel('What did you find?').fill('TEST asked the bank'); await item.getByRole('button', { name: 'Add note', exact: true }).click(); await expect(item).toContainText('Being checked · TEST asked the bank');
  await page.screenshot({ path: info.outputPath('payment-exception.png') }); await item.getByLabel('What did you find?').fill('TEST bank corrected it'); await item.getByRole('button', { name: 'Resolve', exact: true }).click(); await expect(item).toHaveCount(0); await page.getByText(/^Recently resolved/).click(); await expect(page.getByText('Resolved · TEST bank corrected it', { exact: false })).toBeVisible();
});

test('a statement receipt with no record and a drawer-only opening are both recorded', async ({ page }) => {
  await signIn(page); await nav(page, 'Bills'); await page.getByRole('button', { name: 'Payments to check', exact: true }).click();
  await page.getByText('Record a statement receipt that is not in the RMS').click(); await page.getByLabel('Amount on the statement (INR)').fill('99'); await page.getByLabel('Details').fill('TEST unknown credit'); await page.getByRole('button', { name: 'Record statement receipt', exact: true }).click(); await expect(page.getByRole('region', { name: 'Open payment exceptions' })).toContainText('statement INR 99.00');
  await page.getByText('Open the cash drawer without a sale (TEST simulation)').click(); await page.locator('.payment-review').getByLabel('Reason', { exact: true }).fill('TEST coins'); await approve(page.locator('.payment-review')); await page.getByRole('button', { name: 'Record drawer opening', exact: true }).click(); await expect(page.getByText('TEST drawer opening recorded.')).toBeVisible();
});

test('disconnection stops payment, a failed load can be retried, and kitchen staff have no Bills', async ({ page, browser }) => {
  await signIn(page); const invoice = await issue(page); await page.route('**/api/v1/payments/invoice/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'DATABASE_BUSY', message: 'The service is busy.' } }) }), { times: 1 });
  await nav(page, 'Bills'); await page.getByRole('button', { name: `Take payment for ${invoice.number}` }).click(); const failed = page.getByRole('dialog', { name: 'Payment', exact: true }); await expect(failed.getByRole('alert')).toBeVisible(); await failed.getByRole('button', { name: 'Load payments again', exact: true }).click(); const modal = await dialog(page, invoice); await expect(modal.getByRole('alert')).toHaveCount(0);
  await modal.getByRole('button', { name: 'Exact amount given', exact: true }).click(); await modal.getByLabel('I have the cash in hand.').check(); await page.context().setOffline(true); await expect(modal.getByText('Disconnected. Nothing can be recorded until the local service reconnects.')).toBeVisible({ timeout: 30000 }); await expect(modal.getByRole('button', { name: 'Confirm INR 430.50 cash' })).toBeDisabled(); await page.context().setOffline(false);
  const context = await browser.newContext(), kitchen = await context.newPage(); await signIn(kitchen, 'kitchen'); await expect(kitchen.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Kitchen', exact: true })).toBeVisible(); await expect(kitchen.getByRole('button', { name: 'Bills', exact: true })).toHaveCount(0); expect((await kitchen.request.get('/api/v1/payments/review')).status()).toBe(403); await context.close();
});

test('Settings shows who may verify UPI and that no real drawer is connected', async ({ page }) => {
  await signIn(page); await nav(page, 'Settings'); await page.getByRole('button', { name: 'Permissions', exact: true }).click(); await expect(page.getByLabel('UPI payment verification')).toHaveValue('pending'); await expect(page.getByText('Who may confirm that a UPI payment arrived', { exact: false })).toContainText('Pending allows only the owner.'); await expect(page.getByLabel('Business-day closing')).toHaveValue('pending');
  await page.getByRole('button', { name: 'Printing and day', exact: true }).click(); await expect(page.getByRole('combobox', { name: 'Cash drawer' })).toHaveValue('simulated'); await expect(page.getByText('No drawer has been chosen or tested.', { exact: false })).toBeVisible();
});
