import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OrderDetail, OrderResult } from '../../src/shared/order-contracts';
import type { BillingPreview, BillingResult } from '../../src/shared/billing-contracts';
import type { InvoiceCorrections } from '../../src/shared/correction-contracts';

const origin = 'http://127.0.0.1:14321';
const credential = () => JSON.parse(readFileSync(resolve('data/browser-checks/corrections-credentials.json'), 'utf8')).ownerCredential as string;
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
/** Issues an invoice of INR 430.50 for a new TEST takeaway order, or for one already sent to the kitchen. */
async function issue(page: Page, saved?: { orderId: string; reference: string; version: number }): Promise<Invoice> {
  const order = saved ?? await create(page), p = await post<BillingPreview>(page, 'billing/preview', { orderId: order.orderId, expectedVersion: order.version, discount: null });
  const result = await post<Extract<BillingResult, { kind: 'issued' }>>(page, 'billing/issue', { payload: { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: { type: 'standard', customerName: null }, print: false, confirmed: true }, approvalToken: null });
  return { ...result.invoices[0], reference: order.reference };
}
async function corrections(page: Page, id: string): Promise<InvoiceCorrections> { return (await (await page.request.get('/api/v1/corrections/invoice/' + id)).json()).data; }
async function settle(page: Page, invoice: Invoice, method: 'cash' | 'upi') {
  const { ledgerVersion } = await corrections(page, invoice.id), base = { invoiceId: invoice.id, expectedPaymentVersion: ledgerVersion, amountPaise: 43050 };
  if (method === 'cash') return post(page, 'payments/cash', { payload: { ...base, tenderedPaise: 43050, received: true }, approvalToken: null });
  const payment = await post<{ paymentId: string }>(page, 'payments/upi', { payload: { ...base, reference: 'PAID' + invoice.number.slice(-6) }, approvalToken: null });
  return post(page, 'payments/confirm', { payload: { paymentId: payment.paymentId, expectedVersion: 1, channel: 'merchant-app', reference: null, note: null, reuseReview: null, verified: true }, approvalToken: null });
}
async function openCorrections(page: Page, invoice: Invoice) {
  await nav(page, 'Bills'); await page.getByLabel('Invoice number or order reference').fill(invoice.number); await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await page.getByRole('button', { name: `View invoice ${invoice.number}` }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Credits and refunds', exact: true }).click(); return dialog(page, invoice);
}
async function dialog(page: Page, invoice: Invoice) { const modal = page.getByRole('dialog', { name: `Credits and refunds for ${invoice.number}` }); await expect(modal.locator('.bill-due')).toBeVisible(); return modal; }
async function reviewCredit(modal: Locator, quantity: string, next: 'release' | 'final', reason: string) {
  await modal.getByLabel('Quantity of TEST Chicken Biryani', { exact: false }).fill(quantity); await modal.getByLabel('What happens to these items?').selectOption(next);
  await modal.getByLabel('Reason for the credit note').fill(reason); await modal.getByRole('button', { name: 'Review credit note', exact: true }).click(); await expect(modal.getByRole('heading', { name: 'Review before issuing' })).toBeFocused();
}
async function issueCredit(modal: Locator, total: string) {
  await approve(modal); await modal.getByLabel('I checked the items and the total.', { exact: false }).check(); await modal.getByRole('button', { name: `Issue credit note for INR ${total}`, exact: true }).click();
  await expect(modal.getByText(/^Credit note TCN\/.+ issued\./)).toBeVisible();
}
async function askRefund(modal: Locator, amount: string, destination: string, reason: string) {
  await modal.getByLabel('Amount to return (INR)').fill(amount); await modal.getByLabel('How is it returned?').selectOption(destination); await modal.getByLabel('Reason for the refund').fill(reason); await modal.getByLabel('I checked the payment and the amount.').check();
  await modal.getByRole('button', { name: `Ask for refund of INR ${amount}`, exact: true }).click(); await expect(modal.getByText(`Refund of INR ${amount} asked for.`, { exact: false })).toBeVisible();
}
async function approveRefund(modal: Locator, amount: string) { await modal.getByRole('button', { name: 'Approve refund', exact: true }).first().click(); await approve(modal); await modal.getByLabel(new RegExp(`^Return INR ${amount}`)).check(); await modal.getByRole('group', { name: 'Approve this refund' }).getByRole('button', { name: 'Approve refund', exact: true }).click(); await expect(modal.getByText(`Refund of INR ${amount} approved. Nothing is returned yet.`)).toBeVisible(); }
async function approve(scope: Locator) { await scope.getByLabel('Approving owner staff ID').fill('test.owner'); await scope.getByLabel('Approving owner password').fill(credential()); }
async function look(page: Page, modal: Locator) { await noOverflow(page); await contrast(modal); await targets(modal); expect(await modal.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); }

for (const width of [1366, 1024, 768, 390, 683]) test(`credit note and refund screens at ${width}px keep focus, touch, contrast, overflow and reduced motion`, async ({ page }, info) => {
  const shot = async (name: string) => { await page.screenshot({ path: info.outputPath(`${name}-${width}.png`) }); };
  await page.setViewportSize({ width, height: width === 390 ? 844 : 768 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page); const invoice = await issue(page); await settle(page, invoice, 'cash'); const modal = await openCorrections(page, invoice);
  await expect(modal).toBeFocused(); await expect(modal.locator('.bill-due')).toHaveText(/Amount dueINR 0\.00Paid/); await look(page, modal); await shot('corrections-open');
  await expect(modal.getByRole('button', { name: 'Review credit note', exact: true })).toBeDisabled(); await modal.getByLabel('Quantity of TEST Chicken Biryani', { exact: false }).fill('3'); await expect(modal.getByText('Enter a whole number from 0 to 2.')).toBeVisible();
  await reviewCredit(modal, '1', 'final', 'TEST wrong dish served'); const preview = modal.getByRole('region', { name: 'Credit note preview' });
  await expect(preview).toContainText('This does not return any money.'); const total = (await preview.locator('.bill-total dd').innerText()).replace('INR ', ''); expect(total).toBe('215.24'); // tax halves of INR 5.125 round down; the last unit returns the rest
  await expect(preview.getByRole('button', { name: /^Issue credit note/ })).toBeDisabled(); await look(page, modal); await shot('credit-preview');
  await issueCredit(modal, total); await expect(modal.getByText(`No money was returned: INR ${total} is now owed back to the customer.`, { exact: false })).toHaveClass('ab-banner'); // never the success style while money is owed
  await expect(modal.locator('.bill-due')).toHaveText(new RegExp(`Owed back to the customerINR ${total.replace('.', '\\.')}Paid`)); await expect(modal.getByLabel('Amount to return (INR)')).toHaveValue(total); await modal.evaluate(e => { e.scrollTop = 0; }); await look(page, modal); await shot('refund-owed');
  await askRefund(modal, total, 'cash-in-hand', 'TEST wrong dish served'); await expect(modal.getByText('Waiting for owner', { exact: true })).toBeVisible(); await approveRefund(modal, total); await expect(modal.locator('.bill-due')).toContainText(`INR ${total}`);
  await modal.getByRole('button', { name: 'Cash handed over', exact: true }).click(); await expect(modal.getByText('Record cash handed over')).toBeFocused(); await expect(modal.getByRole('button', { name: `Confirm INR ${total} cash returned` })).toBeDisabled(); await look(page, modal); await modal.getByLabel(`I gave the customer INR ${total} in cash.`).check(); await shot('refund-cash');
  await modal.getByRole('button', { name: `Confirm INR ${total} cash returned` }).click(); await expect(modal.getByText(`Refund of INR ${total} returned. TEST drawer opening recorded.`)).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/Amount dueINR 0\.00Paid/);
  await expect(modal.getByRole('region', { name: 'Refunds on this invoice' })).toContainText('Returned'); await modal.getByText(/^Credit note TCN\/.+ as issued$/).click(); await expect(modal.locator('pre')).toContainText('CREDIT NOTE'); await expect(modal.locator('pre')).toContainText(invoice.number); await expect(modal.locator('pre')).not.toContainText('9999999999'); await look(page, modal); await modal.evaluate(e => { e.scrollTop = 0; }); await shot('refund-returned');
  await modal.getByRole('button', { name: 'Close credits and refunds', exact: true }).click(); await expect(modal).toHaveCount(0); const row = page.getByRole('row').filter({ hasText: invoice.number }); await expect(row).toContainText(`INR ${total} credited`); await noOverflow(page); await shot('bills-credited');
});

test('a UPI refund that fails stays owed, is retried, and completes once with its own reference', async ({ page }, info) => {
  await signIn(page); const invoice = await issue(page); await settle(page, invoice, 'upi'); const modal = await openCorrections(page, invoice);
  await modal.getByRole('button', { name: 'Everything left on this invoice', exact: true }).click(); await reviewCredit(modal, '2', 'final', 'TEST order never served'); await issueCredit(modal, '430.50'); await expect(modal.locator('.bill-due')).toHaveText(/Owed back to the customerINR 430\.50Credited/);
  await askRefund(modal, '430.50', 'original-upi', 'TEST order never served'); await approveRefund(modal, '430.50');
  const send = async (button: string) => { await modal.getByRole('button', { name: button, exact: true }).click(); await modal.getByLabel('I sent INR 430.50 in the restaurant’s own app.').check(); await modal.getByRole('button', { name: 'Mark as sent', exact: true }).click(); await expect(modal.getByText('Sent · not confirmed', { exact: true })).toBeVisible(); };
  await send('Send UPI refund'); await expect(modal.getByText('It counts as returned only once it is confirmed.', { exact: false })).toHaveClass('ab-banner'); await expect(modal.getByRole('button', { name: 'Withdraw refund', exact: true })).toHaveCount(0);
  await modal.getByRole('button', { name: 'Refund failed', exact: true }).click(); await modal.getByLabel('What happened?').fill('TEST app shows failed'); await modal.getByLabel('I checked the restaurant’s account and this refund did not go through.').check(); await modal.getByRole('button', { name: 'Record failure', exact: true }).click();
  await expect(modal.getByText('Failed · still owed', { exact: true })).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/Owed back to the customerINR 430\.50/); await modal.evaluate(e => { e.scrollTop = 0; }); await page.screenshot({ path: info.outputPath('refund-failed.png') });
  await modal.getByRole('button', { name: 'Close credits and refunds', exact: true }).click(); await page.getByRole('button', { name: 'Payments to check', exact: true }).click(); const review = page.getByRole('region', { name: 'Payments to check' }); await expect(review.getByRole('region', { name: 'Refunds to finish' })).toContainText('1 failed attempt'); await look(page, review); await page.screenshot({ path: info.outputPath('refunds-to-finish.png') });
  await review.getByRole('button', { name: `Open refund on ${invoice.number}` }).click(); await dialog(page, invoice); await send('Try UPI refund again');
  await modal.getByRole('button', { name: 'Confirm UPI refund', exact: true }).click(); await modal.getByLabel('Where did you see the refund?').selectOption('bank-app'); await modal.getByLabel(/^I saw this refund of INR 430\.50/).check(); await expect(modal.getByRole('button', { name: 'Confirm refund returned', exact: true })).toBeDisabled();
  await modal.getByLabel('Refund reference').fill('PAID' + invoice.number.slice(-6)); await modal.getByRole('button', { name: 'Confirm refund returned', exact: true }).click(); await expect(modal.getByRole('alert')).toBeVisible(); // the original payment's reference is not evidence of a refund
  await modal.getByLabel('Refund reference').fill('RFND' + invoice.number.slice(-6)); await modal.getByRole('button', { name: 'Confirm refund returned', exact: true }).click(); await expect(modal.getByText('Refund of INR 430.50 returned.', { exact: false })).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/Amount dueINR 0\.00Credited/);
  const view = await corrections(page, invoice.id); expect(view.refunds.map(refund => [refund.state, refund.failedAttempts])).toEqual([['completed', 1]]); expect([view.invoice.refundedPaise, view.refundDuePaise, view.openRefundPaise]).toEqual([43050, 0, 0]);
});

test('an operator asks for a refund and only the owner approves it; a refund without a credit reopens the balance', async ({ page, browser }, info) => {
  await signIn(page, 'counter'); const invoice = await issue(page); await settle(page, invoice, 'cash'); const modal = await openCorrections(page, invoice);
  await modal.getByRole('button', { name: 'Refund', exact: true }).click(); await modal.getByLabel('Amount to return (INR)').fill('500'); await expect(modal.getByText('At most INR 430.50 can still be refunded.')).toBeVisible();
  await modal.getByLabel('Amount to return (INR)').fill('30.50'); await modal.getByLabel('How is it returned?').selectOption('cash-in-hand'); await modal.getByLabel('Reason for the refund').fill('TEST overpaid by friend'); await modal.getByLabel('I checked the payment and the amount.').check();
  const ask = modal.getByRole('button', { name: 'Ask for refund of INR 30.50', exact: true }); await expect(ask).toBeDisabled(); await modal.getByLabel('I understand that INR 30.50 will be due again.').check(); await page.screenshot({ path: info.outputPath('refund-reopens-balance.png') }); await ask.click(); await expect(modal.getByText('Waiting for owner', { exact: true })).toBeVisible();
  await modal.getByRole('button', { name: 'Approve refund', exact: true }).click(); await modal.getByLabel('Approving owner staff ID').fill('test.counter'); await modal.getByLabel('Approving owner password').fill('246810'); await modal.getByLabel(/^Return INR 30\.50/).check(); await modal.getByRole('group', { name: 'Approve this refund' }).getByRole('button', { name: 'Approve refund', exact: true }).click(); await expect(modal.getByRole('alert')).toContainText('The approving owner credential was not accepted.'); await modal.getByRole('button', { name: 'Back', exact: true }).click();
  expect((await corrections(page, invoice.id)).refunds[0].state).toBe('requested');
  const context = await browser.newContext(); try { const owner = await context.newPage(); await signIn(owner); const theirs = await openCorrections(owner, invoice); await approveRefund(theirs, '30.50'); } finally { await context.close(); }
  await expect(modal.getByText('This invoice changed on another device. Check the figures before continuing.')).toBeVisible(); await modal.getByRole('button', { name: 'Cash handed over', exact: true }).click(); await modal.getByLabel('I gave the customer INR 30.50 in cash.').check(); await modal.getByRole('button', { name: 'Confirm INR 30.50 cash returned' }).click();
  await expect(modal.getByText('The invoice has INR 30.50 due again.', { exact: false })).toBeVisible(); await expect(modal.locator('.bill-due')).toHaveText(/Amount dueINR 30\.50Part paid/);
});

test('a credit note whose response is lost is held, found again and never issued twice', async ({ page }, info) => {
  await signIn(page); const invoice = await issue(page), modal = await openCorrections(page, invoice); let lost = 0;
  await page.route('**/api/v1/corrections/credit', async route => { lost++; await route.fetch(); await route.abort('connectionreset'); }, { times: 1 });
  await reviewCredit(modal, '1', 'final', 'TEST lost response'); await approve(modal); await modal.getByLabel('I checked the items and the total.', { exact: false }).check(); await modal.getByRole('button', { name: /^Issue credit note for/ }).click();
  await expect(modal.getByText(/^Unconfirmed request held · credit note of/)).toBeVisible(); await expect(modal.getByRole('button', { name: 'Review credit note', exact: true })).toBeDisabled(); await page.screenshot({ path: info.outputPath('credit-held.png') });
  await modal.getByRole('button', { name: 'Check outcome', exact: true }).click(); await expect(modal.getByText(/^Credit note TCN\/.+ issued\./)).toBeVisible(); expect(lost).toBe(1); expect((await corrections(page, invoice.id)).credits).toHaveLength(1);
  await modal.getByRole('button', { name: 'Credit note', exact: true }).click(); await modal.getByLabel('What is being corrected?').selectOption('amount'); await modal.getByLabel('Line', { exact: true }).selectOption({ index: 1 }); await modal.getByLabel('Reduce by, including tax (INR)').fill('10.50'); await modal.getByLabel('Reason for the credit note').fill('TEST late service'); await modal.getByRole('button', { name: 'Review credit note', exact: true }).click(); await expect(modal.getByRole('region', { name: 'Credit note preview' })).toContainText('INR 10.50');
});

test('cancelling a sent, billed and paid order needs a credit, a kitchen amendment and a completed refund first', async ({ page }, info) => {
  await signIn(page); const order = await create(page), detail = async () => (await (await page.request.get('/api/v1/orders/' + order.orderId)).json()).data as OrderDetail, before = await detail();
  await post(page, 'kitchen/dispatch', { payload: { orderId: order.orderId, expectedVersion: before.order.version, expectedSettingsVersion: before.settingsVersion, expectedSessionId: null, expectedSessionVersion: null, confirmed: true }, approvalToken: null });
  const invoice = await issue(page, { ...order, version: (await detail()).order.version }); await settle(page, invoice, 'cash'); await openOrder(page, invoice.reference);
  const cancel = page.getByRole('dialog', { name: 'Cancel whole order' }), review = async () => { await page.getByRole('button', { name: 'Cancel whole order', exact: true }).click(); await cancel.getByLabel('Cancellation reason', { exact: true }).fill('TEST guest left'); await cancel.getByRole('button', { name: 'Review cancellation', exact: true }).click(); await expect(cancel.getByRole('list', { name: 'What cancelling needs' })).toBeVisible(); };
  await review(); const steps = cancel.getByRole('list', { name: 'What cancelling needs' }); await expect(steps).toContainText('2 items billed'); await expect(steps).toContainText('2 items sent'); await expect(steps).toContainText('INR 430.50 received from the customer');
  await cancel.getByLabel('I confirm the reviewed cancellation.', { exact: true }).check(); await expect(cancel.getByRole('button', { name: 'Confirm cancellation', exact: true })).toBeDisabled(); await look(page, cancel);
  const gaps = await cancel.getByRole('region', { name: 'Cancellation preview' }).evaluate(section => [...section.children].slice(1).map((child, index) => Math.round(child.getBoundingClientRect().top - section.children[index].getBoundingClientRect().bottom))); expect(Math.min(...gaps), 'notices and fields never touch').toBeGreaterThanOrEqual(8);
  await cancel.getByRole('heading', { name: 'Review cancellation', exact: true }).evaluate(heading => heading.scrollIntoView()); await page.screenshot({ path: info.outputPath('cancel-consequences.png') });
  await cancel.getByRole('button', { name: `Credits and refunds for ${invoice.number}` }).click(); const modal = await dialog(page, invoice); await modal.getByRole('button', { name: 'Everything left on this invoice', exact: true }).click(); await reviewCredit(modal, '2', 'release', 'TEST guest left'); await issueCredit(modal, '430.50');
  await askRefund(modal, '430.50', 'cash-in-hand', 'TEST guest left'); await approveRefund(modal, '430.50'); await modal.getByRole('button', { name: 'Close credits and refunds', exact: true }).click(); await expect(page.getByText('INR 430.50 is still to be returned to the customer.', { exact: false })).toBeVisible();
  await nav(page, 'Kitchen'); await page.locator('article').filter({ hasText: invoice.reference }).first().getByRole('button', { name: 'Review sent amendment', exact: true }).click(); const amend = page.getByRole('dialog');
  await amend.getByLabel('Sent quantity to reduce', { exact: true }).fill('2'); await amend.getByLabel('Amendment reason', { exact: true }).fill('TEST guest left'); await amend.getByLabel('Reduced items were already prepared.', { exact: true }).check(); await amend.getByLabel('Prepared waste or loss reason', { exact: true }).fill('TEST cooked and discarded'); await amend.getByRole('button', { name: 'Preview amendment', exact: true }).click(); await amend.getByLabel('Approving owner staff ID', { exact: true }).fill('test.owner'); await amend.getByLabel('Approving owner password', { exact: true }).fill(credential()); await amend.getByLabel('I confirm the reviewed sent amendment.', { exact: true }).check(); await amend.getByRole('button', { name: 'Confirm sent amendment', exact: true }).click(); await expect(amend).toHaveCount(0);
  await openOrder(page, invoice.reference); await review(); await expect(steps).toContainText('nothing left to credit'); await expect(steps).toContainText('nothing sent is left'); await expect(steps).toContainText('INR 430.50 received'); await cancel.getByLabel('I confirm the reviewed cancellation.', { exact: true }).check(); await expect(cancel.getByRole('button', { name: 'Confirm cancellation', exact: true })).toBeDisabled();
  await cancel.getByRole('button', { name: `Credits and refunds for ${invoice.number}` }).click(); await dialog(page, invoice); await modal.getByRole('button', { name: 'Cash handed over', exact: true }).click(); await modal.getByLabel('I gave the customer INR 430.50 in cash.').check(); await modal.getByRole('button', { name: 'Confirm INR 430.50 cash returned' }).click(); await expect(modal.getByText('Refund of INR 430.50 returned.', { exact: false })).toBeVisible(); await modal.getByRole('button', { name: 'Close credits and refunds', exact: true }).click();
  await review(); await expect(steps).toContainText('nothing is held'); const approver = cancel.getByLabel('Approving owner staff ID', { exact: true }); if (await approver.count()) { await approver.fill('test.owner'); await cancel.getByLabel('Approving owner password', { exact: true }).fill(credential()); } await cancel.getByLabel('I confirm the reviewed cancellation.', { exact: true }).check(); await page.screenshot({ path: info.outputPath('cancel-ready.png') }); await cancel.getByRole('button', { name: 'Confirm cancellation', exact: true }).click(); await expect(cancel).toHaveCount(0);
  expect((await detail()).order.status).toBe('cancelled'); const kept = await corrections(page, invoice.id); expect([kept.invoice.payablePaise, kept.invoice.creditedPaise, kept.invoice.confirmedPaise, kept.invoice.refundedPaise, kept.refundDuePaise]).toEqual([43050, 43050, 43050, 43050, 0]);
});

test('failed reads and a lost connection never look like recorded corrections', async ({ page, context }, info) => {
  await signIn(page); const invoice = await issue(page); await page.route('**/api/v1/corrections/invoice/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'DATABASE_BUSY', message: 'The service is busy.' } }) }), { times: 1 });
  await nav(page, 'Bills'); await page.getByLabel('Invoice number or order reference').fill(invoice.number); await page.getByRole('button', { name: 'Apply filters', exact: true }).click(); await page.getByRole('button', { name: `View invoice ${invoice.number}` }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Credits and refunds', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible(); await page.getByRole('dialog').getByRole('button', { name: 'Load again', exact: true }).click(); const modal = await dialog(page, invoice);
  await modal.getByRole('button', { name: 'Refund', exact: true }).click(); await expect(modal.getByText('No money was received on this invoice, so there is nothing to refund.')).toBeVisible(); await modal.getByRole('button', { name: 'Credit note', exact: true }).click();
  await context.setOffline(true); await expect(modal.getByText('Disconnected. Nothing can be recorded until the local service reconnects.')).toBeVisible({ timeout: 20000 }); await expect(modal.getByRole('button', { name: 'Review credit note', exact: true })).toBeDisabled(); await page.screenshot({ path: info.outputPath('corrections-disconnected.png') }); await context.setOffline(false);
});
