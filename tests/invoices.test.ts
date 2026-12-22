import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { grantApproval } from '../src/server/auth.js';
import { openDatabase } from '../src/server/db/database.js';
import { readKitchen } from '../src/server/kitchen.js';
import { billingOperation, billingOutcome, listInvoices, readInvoice } from '../src/server/invoicing.js';
import { mutateOrder, previewOrderCancellation } from '../src/server/orders.js';
import { readPrintJob } from '../src/server/printing.js';
import { orderCalculationInput } from '../src/server/billing.js';
import { currentSessionRoot, mutateSession, readSessionDetail, tableGridVersion } from '../src/server/table-sessions.js';
import { emptyOrderMeta } from '../src/shared/order-contracts.js';
import type { BillingResult } from '../src/shared/billing-contracts.js';
import { billsFixture } from './helpers/bills-fixture.js';
import { kitchenCredential } from './helpers/kitchen-fixture.js';

const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
const issued = (result: BillingResult) => { assert.equal(result.kind, 'issued'); return result as Extract<BillingResult, { kind: 'issued' }>; };
const count = (db: { prepare: (sql: string) => { get: () => unknown } }, table: string) => Number((db.prepare(`SELECT COUNT(*) n FROM ${table}`).get() as { n: number }).n);
const jobText = (db: ReturnType<typeof billsFixture>['db'], id: string) => JSON.parse(String(db.prepare('SELECT payload_json FROM print_jobs WHERE id=?').get(id)!.payload_json)).text as string;

test('a draft bill covers what is not yet invoiced, and printing it allocates no number', () => {
  const b = billsFixture(), order = b.create(), draft = b.preview(order.orderId);
  assert.deepEqual(draft.calculation.totals, { grossPaise: 41000, discountPaise: 0, taxablePaise: 41000, taxPaise: 2050, unroundedPaise: 43050, roundingPaise: 0, payablePaise: 43050 });
  assert.deepEqual(draft.issue, { available: true, reason: null, registration: 'registered' }); assert.deepEqual(draft.invoices, []); assert.equal(draft.destination, 'Takeaway');
  const versionBefore = b.version(order.orderId);
  const printed = b.operation('print-draft', { orderId: order.orderId, expectedVersion: draft.orderVersion, previewToken: draft.calculation.token, discount: null, split: null, confirmed: true });
  assert.equal(printed.kind, 'draft-printed');
  const first = printed as Extract<BillingResult, { kind: 'draft-printed' }>;
  assert.deepEqual(first.references, [`DRAFT/${order.reference}/1`]);
  const text = jobText(b.db, first.printJobIds[0]);
  assert.match(text, /DRAFT BILL - NOT AN INVOICE/); assert.match(text, /TEST CGST 2\.50%/); assert.match(text, /430\.50/); assert.doesNotMatch(text, /TEST\/2627/);
  const again = b.operation('print-draft', { orderId: order.orderId, expectedVersion: draft.orderVersion, previewToken: draft.calculation.token, discount: null, split: null, confirmed: true }) as Extract<BillingResult, { kind: 'draft-printed' }>;
  assert.deepEqual(again.references, [`DRAFT/${order.reference}/2`]);
  assert.equal(count(b.db, 'invoices'), 0); assert.equal(b.version(order.orderId), versionBefore, 'drafts never change the order');
  assert.throws(() => b.operation('print-draft', { orderId: order.orderId, expectedVersion: draft.orderVersion, previewToken: '0'.repeat(64), discount: null, split: null, confirmed: true }), code('PREVIEW_CONFLICT'));
});

test('issuing takes the next number in the series, stores an immutable snapshot, links the order and queues the receipt', () => {
  const b = billsFixture(), order = b.create(), versionBefore = b.version(order.orderId);
  const result = issued(b.issue(order.orderId));
  assert.equal(result.invoices.length, 1); assert.equal(result.invoices[0].number, 'TEST/2627/000001'); assert.equal(result.invoices[0].payablePaise, 43050);
  assert(result.version > versionBefore); assert.equal(result.printJobIds.length, 1);
  const row = b.db.prepare('SELECT * FROM invoices').get()!;
  assert.equal(row.series, 'TEST'); assert.equal(row.financial_year, '2627'); assert.equal(row.sequence, 1); assert.equal(row.origin, 'test'); assert.equal(row.day_id, b.dayId);
  const detail = b.detail(order.orderId);
  assert.deepEqual(detail.dependencies.invoices, [{ id: result.invoices[0].id, number: 'TEST/2627/000001', balancePaise: 43050 }]);
  assert.equal(detail.order.lines[0].allocatedQuantity, 2);
  assert.throws(() => b.preview(order.orderId), code('ORDER_NOT_BILLABLE'), 'nothing remains to bill');
  const text = jobText(b.db, result.printJobIds[0]);
  for (const expected of ['INVOICE', 'TEST/2627/000001', 'TEST Al Bayt Kitchen', 'TEST 1 Market Road, Kochi', 'Registration: TEST-REG-0001', 'TEST SGST 2.50%', 'TOTAL', '430.50', 'Amount due', 'TEST - NOT FOR TRADING']) assert(text.includes(expected), `receipt shows ${expected}`);
  assert.doesNotMatch(text, /DUPLICATE|DRAFT/);
  const view = readInvoice(b.db, b.config, b.owner.sessionToken, result.invoices[0].id, b.ctx);
  assert.equal(view.number, 'TEST/2627/000001'); assert.equal(view.balancePaise, 43050); assert.equal(view.snapshot.invoice!.calculationToken.length, 64); assert.equal(view.snapshot.totals.payablePaise, 43050);
  assert.equal(view.printJobs.length, 1); assert.equal(view.printJobs[0].duplicate, false);
  const list = listInvoices(b.db, b.config, b.owner.sessionToken, { before: undefined, query: null }, b.ctx);
  assert.deepEqual(list.invoices.map(i => i.number), ['TEST/2627/000001']); assert.equal(list.invoices[0].orderReference, order.reference);
  assert.equal(listInvoices(b.db, b.config, b.owner.sessionToken, { before: undefined, query: 'nothing-like-this' }, b.ctx).invoices.length, 0);
  assert.equal(listInvoices(b.db, b.config, b.owner.sessionToken, { before: undefined, query: '000001' }, b.ctx).invoices.length, 1);
  assert.equal(b.db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='billing.issue' AND entity_id=?").get(result.invoices[0].id)!.n, 1);
});

test('issue is idempotent and refuses stale previews, changed requests and stale order versions', () => {
  const b = billsFixture(), order = b.create(), key = randomUUID(), p = b.preview(order.orderId);
  const body = { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: b.standard, print: true, confirmed: true };
  assert.throws(() => b.operation('issue', { ...body, previewToken: b.preview(order.orderId, { discount: { kind: 'fixed', amountPaise: 100, reason: 'TEST other discount' } }).calculation.token }), code('PREVIEW_CONFLICT'));
  const first = issued(b.operation('issue', body, b.owner, key));
  assert.deepEqual(b.operation('issue', body, b.owner, key), first, 'the same request returns the original invoice');
  assert.equal(count(b.db, 'invoices'), 1); assert.equal(count(b.db, 'print_jobs'), 1);
  assert.throws(() => b.operation('issue', { ...body, print: false }, b.owner, key), code('IDEMPOTENCY_CONFLICT'));
  assert.throws(() => b.operation('issue', body), code('VERSION_CONFLICT'), 'a second device with the old version cannot issue again');
  assert.equal(count(b.db, 'invoices'), 1);
  const outcome = billingOutcome(b.db, b.config, b.owner.sessionToken, key, b.ctx);
  assert.deepEqual(outcome, first); assert.equal(billingOutcome(b.db, b.config, b.staff('operator').sessionToken, key, b.ctx), null, 'another account cannot read this outcome');
});

test('without a series, a restaurant identity or an open day, final issue is refused while drafts still work', () => {
  const b = billsFixture(':memory:', '2026-10-25T10:00:00.000Z', { invoicing: false }), order = b.create(), p = b.preview(order.orderId);
  assert.equal(p.issue.available, false); assert.match(p.issue.reason!, /invoice series/i);
  assert.throws(() => b.issue(order.orderId), code('INVOICING_UNCONFIGURED'));
  assert.equal(b.operation('print-draft', { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, confirmed: true }).kind, 'draft-printed');
  b.save({ ...b.settings, invoicing: { prefix: 'TEST', firstNumber: 1, yearStartMonth: 4 }, identity: { ...b.settings.identity, address: null } }, 2);
  assert.throws(() => b.issue(order.orderId), code('IDENTITY_UNCONFIGURED'));
  assert.equal(count(b.db, 'invoices'), 0);
});

test('numbers restart each financial year in India time, are never reused, and survive failed attempts and restarts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-invoices-'));
  try {
    const b = billsFixture(join(dir, 'test.sqlite'), '2027-03-31T17:00:00.000Z'), late = b.create(), early = b.create(), failed = b.create();
    b.setClock('2027-03-31T18:29:00.000Z'); b.relogin(); assert.equal(issued(b.issue(late.orderId)).invoices[0].number, 'TEST/2627/000001', '23:59 IST on 31 March is still 2026-27');
    b.setClock('2027-03-31T18:31:00.000Z'); b.relogin(); assert.equal(issued(b.issue(early.orderId)).invoices[0].number, 'TEST/2728/000001', '00:01 IST on 1 April starts 2027-28');
    assert.throws(() => b.issue(failed.orderId, { discount: { kind: 'fixed', amountPaise: 6000, reason: 'TEST above limit' } }), code('APPROVAL_REQUIRED'));
    assert.equal(issued(b.issue(failed.orderId)).invoices[0].number, 'TEST/2728/000002', 'a refused attempt consumes no number');
    b.db.close();
    const reopened = openDatabase(join(dir, 'test.sqlite'));
    try { assert.deepEqual(reopened.prepare('SELECT number FROM invoices ORDER BY ordinal').all().map(r => r.number), ['TEST/2627/000001', 'TEST/2728/000001', 'TEST/2728/000002']); } finally { reopened.close(); }
    const again = billsFixture(join(dir, 'other.sqlite'), '2027-04-02T10:00:00.000Z'); const first = again.create(), second = again.create();
    assert.equal(issued(again.issue(first.orderId)).invoices[0].number, 'TEST/2728/000001');
    again.save({ ...again.settings, invoicing: { prefix: 'TEST', firstNumber: 500, yearStartMonth: 4 } }, 2);
    assert.equal(issued(again.issue(second.orderId)).invoices[0].number, 'TEST/2728/000500', 'a later opening number moves forward; no earlier number is reused');
    again.db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a discount above the operator limit needs fresh owner approval, used once when the invoice is issued', () => {
  const b = billsFixture(), operator = b.staff('operator'), order = b.create(), discount = { kind: 'fixed', amountPaise: 6000, reason: 'TEST service delay' };
  assert.throws(() => b.issue(order.orderId, { discount }, operator), code('APPROVAL_REQUIRED'));
  assert.equal(count(b.db, 'invoices'), 0);
  const p = b.preview(order.orderId, { discount }, operator); assert.equal(p.authority.requiresApproval, true);
  const approval = grantApproval(b.db, b.config, operator, b.owner.staff.loginId, kitchenCredential, p.authority.binding!, b.ctx).approvalToken, key = randomUUID();
  const result = issued(b.issue(order.orderId, { discount }, operator, key, approval));
  assert.equal(result.invoices[0].payablePaise, 43050 - 6000 - 300, 'discount of 60.00 also reduces the 5% tax by 3.00');
  const audit = b.db.prepare("SELECT approver_id,details_json FROM audit_events WHERE action='billing.issue'").get()!;
  assert.equal(audit.approver_id, b.owner.staff.id); assert.equal(JSON.parse(String(audit.details_json)).approval.amountPaise, 6000);
  assert.deepEqual(b.operation('issue', { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount, split: null, particulars: b.standard, print: true, confirmed: true }, operator, key, approval), result, 'a replay returns the result without using the approval again');
  const snapshot = readInvoice(b.db, b.config, operator.sessionToken, result.invoices[0].id, b.ctx).snapshot;
  assert.equal(snapshot.discount!.amountPaise, 6000); assert.equal(snapshot.discount!.reason, 'TEST service delay');
  const within = b.create(); assert.equal(issued(b.issue(within.orderId, { discount: { kind: 'fixed', amountPaise: 4100, reason: 'TEST within limit' } }, operator)).invoices.length, 1, 'within the limit no approval is needed');
});

test('a split issues one invoice per bill in one step, and every quantity is invoiced exactly once', () => {
  const b = billsFixture(), order = b.create(3, true), line = b.detail(order.orderId).order.lines[0].id;
  const split = [{ id: 'guest-1', lines: [{ lineId: line, quantity: 1 }] }, { id: 'guest-2', lines: [{ lineId: line, quantity: 2 }] }];
  assert.throws(() => b.issue(order.orderId, { split: [{ id: 'guest-1', lines: [{ lineId: line, quantity: 1 }] }, { id: 'guest-2', lines: [{ lineId: line, quantity: 1 }] }] }), code('ALLOCATION_INVALID'));
  assert.equal(count(b.db, 'invoices'), 0);
  const p = b.preview(order.orderId, { split });
  const result = issued(b.issue(order.orderId, { split }));
  assert.deepEqual(result.invoices.map(i => i.number), ['TEST/2627/000001', 'TEST/2627/000002']);
  assert.deepEqual(result.invoices.map(i => i.payablePaise), p.split!.children.map(c => c.totals.payablePaise));
  assert.equal(result.invoices.reduce((n, i) => n + i.payablePaise, 0), p.calculation.totals.payablePaise);
  assert.deepEqual(b.db.prepare('SELECT line_ref,SUM(quantity) q FROM invoice_allocations GROUP BY line_ref').all().map(r => [r.line_ref, r.q]), [[line, 3]]);
  const second = readInvoice(b.db, b.config, b.owner.sessionToken, result.invoices[1].id, b.ctx);
  assert.deepEqual(second.split, { index: 2, count: 2 }); assert.match(second.text, /Bill 2 of 2/);
});

test('business invoices need registered billing and complete, format-checked particulars', () => {
  const b = billsFixture(), order = b.create();
  assert.throws(() => b.issue(order.orderId, { particulars: { type: 'business', legalName: 'TEST Traders', address: 'TEST Road', gstin: 'not-valid' } }), code('INVALID_REQUEST'));
  assert.throws(() => b.issue(order.orderId, { particulars: { type: 'business', legalName: 'TEST Traders', gstin: '32ABCDE1234F1Z5' } }), code('INVALID_REQUEST'));
  const result = issued(b.issue(order.orderId, { particulars: { type: 'business', legalName: 'TEST Traders Pvt', address: 'TEST 9 Port Road, Kochi', gstin: '32ABCDE1234F1Z5' } }));
  const detail = readInvoice(b.db, b.config, b.owner.sessionToken, result.invoices[0].id, b.ctx);
  assert.equal(detail.documentType, 'business'); assert.match(detail.text, /Bill to: TEST Traders Pvt/); assert.match(detail.text, /GSTIN: 32ABCDE1234F1Z5/);
  const unregistered = billsFixture(':memory:', '2026-10-25T10:00:00.000Z', { registration: 'unregistered' }), other = unregistered.create();
  assert.throws(() => unregistered.issue(other.orderId, { particulars: { type: 'business', legalName: 'TEST Traders Pvt', address: 'TEST 9 Port Road, Kochi', gstin: '32ABCDE1234F1Z5' } }), code('B2B_UNAVAILABLE'));
  assert.equal(issued(unregistered.issue(other.orderId, { particulars: { type: 'standard', customerName: 'TEST Guest' } })).invoices[0].payablePaise, 41000, 'unregistered billing adds no tax');
});

test('a duplicate reprints the stored invoice with its number unchanged and creates no new sale', () => {
  const b = billsFixture(), operator = b.staff('operator'), order = b.create(), result = issued(b.issue(order.orderId)), invoiceId = result.invoices[0].id;
  b.save({ ...b.settings, identity: { ...b.settings.identity, name: 'TEST Renamed Restaurant' } }, 2);
  const duplicate = b.operation('duplicate', { invoiceId, reason: 'TEST customer asked for a copy', confirmed: true }, operator);
  assert.equal(duplicate.kind, 'duplicate-queued');
  const text = jobText(b.db, (duplicate as Extract<BillingResult, { kind: 'duplicate-queued' }>).printJobId);
  assert.match(text, /DUPLICATE/); assert.match(text, /TEST\/2627\/000001/); assert.match(text, /TEST Al Bayt Kitchen/); assert.doesNotMatch(text, /Renamed/); assert.match(text, /430\.50/);
  assert.equal(count(b.db, 'invoices'), 1);
  assert.equal(b.db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='billing.duplicate'").get()!.n, 1);
  assert.throws(() => b.operation('duplicate', { invoiceId, reason: 'x', confirmed: true }, operator), code('INVALID_REQUEST'));
  assert.throws(() => b.operation('duplicate', { invoiceId: randomUUID(), reason: 'TEST missing', confirmed: true }), code('NOT_FOUND'));
  assert.equal(readInvoice(b.db, b.config, b.owner.sessionToken, invoiceId, b.ctx).printJobs.filter(job => job.duplicate).length, 1);
});

test('issued invoices and their allocations cannot be rewritten or removed', () => {
  const b = billsFixture(), result = issued(b.issue(b.create().orderId)), id = result.invoices[0].id;
  assert.throws(() => b.db.prepare('UPDATE invoices SET payable_paise=1 WHERE id=?').run(id), /immutable/);
  assert.throws(() => b.db.prepare('DELETE FROM invoices WHERE id=?').run(id), /retained/);
  assert.throws(() => b.db.prepare('UPDATE invoice_allocations SET quantity=1 WHERE invoice_id=?').run(id), /immutable/);
  assert.throws(() => b.db.prepare('DELETE FROM invoice_allocations WHERE invoice_id=?').run(id), /retained/);
  assert.throws(() => b.db.prepare("INSERT INTO invoices(id,number,series,financial_year,sequence,order_id,day_id,document_id,issued_at,actor_id,payable_paise,origin,payload_json) SELECT ?,number,series,financial_year,sequence+1,order_id,day_id,document_id,issued_at,actor_id,payable_paise,origin,payload_json FROM invoices WHERE id=?").run(randomUUID(), id), /UNIQUE/);
});

test('items added after an invoice go on a new invoice, and the first invoice is unchanged', () => {
  const b = billsFixture(), order = b.create(), first = issued(b.issue(order.orderId)), before = readInvoice(b.db, b.config, b.owner.sessionToken, first.invoices[0].id, b.ctx);
  b.add(order.orderId, 1);
  const p = b.preview(order.orderId);
  assert.equal(p.calculation.lines.length, 1); assert.equal(p.calculation.lines[0].quantity, 1); assert.equal(p.calculation.totals.payablePaise, 21526, '205.00 plus 5.125 rounded up in each component');
  assert.deepEqual(p.invoices.map(i => i.number), ['TEST/2627/000001']);
  const second = issued(b.issue(order.orderId));
  assert.equal(second.invoices[0].number, 'TEST/2627/000002');
  assert.deepEqual(readInvoice(b.db, b.config, b.owner.sessionToken, first.invoices[0].id, b.ctx).snapshot, before.snapshot);
  assert.deepEqual(b.detail(order.orderId).dependencies.invoices.map(i => i.number), ['TEST/2627/000001', 'TEST/2627/000002']);
});

test('kitchen staff cannot see bills, and the kitchen queue never lists bill documents', () => {
  const b = billsFixture(), kitchen = b.staff('kitchen'), order = b.create();
  b.op('dispatch', b.base(order.orderId)); const result = issued(b.issue(order.orderId));
  assert.throws(() => listInvoices(b.db, b.config, kitchen.sessionToken, { before: undefined, query: null }, b.ctx), code('FORBIDDEN'));
  assert.throws(() => readInvoice(b.db, b.config, kitchen.sessionToken, result.invoices[0].id, b.ctx), code('FORBIDDEN'));
  assert.throws(() => b.operation('duplicate', { invoiceId: result.invoices[0].id, reason: 'TEST kitchen', confirmed: true }, kitchen), code('FORBIDDEN'));
  const queue = readKitchen(b.db, b.config, kitchen.sessionToken, undefined, undefined, b.ctx);
  assert.equal(queue.tickets.length, 1); assert(queue.tickets.every(t => ['dispatch', 'amendment'].includes(t.document.kind)));
  const owners = readKitchen(b.db, b.config, b.owner.sessionToken, undefined, undefined, b.ctx);
  assert.equal(owners.tickets.length, 1); assert.equal(owners.jobs.some(job => job.document.reference === 'TEST/2627/000001'), true, 'receipt jobs appear in print recovery for owners');
});

test('only the part of a line not yet invoiced is billable, including a partly invoiced line', () => {
  const b = billsFixture(), record = b.detail(b.create(3).orderId).order;
  const partly = orderCalculationInput({ ...record, lines: record.lines.map(line => ({ ...line, allocatedQuantity: 1 })) }, null);
  assert.deepEqual(partly.lines.map(line => line.quantity), [2]);
  assert.throws(() => orderCalculationInput({ ...record, lines: record.lines.map(line => ({ ...line, allocatedQuantity: 3 })) }, null), code('ORDER_NOT_BILLABLE'));
});

test('order charges are invoiced once, a later charge goes on the next invoice, and a charge alone cannot be added', () => {
  const b = billsFixture(), order = b.create(2, false, ['test-service']), p = b.preview(order.orderId);
  assert(p.calculation.lines.some(line => line.id === 'charge:test-service')); assert.equal(p.calculation.totals.payablePaise, 43050 + 2000 + 100);
  const first = issued(b.issue(order.orderId));
  assert.deepEqual(b.db.prepare('SELECT line_ref FROM invoice_allocations WHERE invoice_id=? ORDER BY line_ref').all(first.invoices[0].id).map(r => r.line_ref), [b.detail(order.orderId).order.lines[0].id, 'charge:test-service'].sort());
  assert.equal(b.detail(order.orderId).dependencies.orderChargesAllocated, true);
  assert.throws(() => b.add(order.orderId, 0, ['test-delivery']), code('CHARGE_NEEDS_ITEMS'), 'a charge with nothing left to bill would never be invoiced');
  b.add(order.orderId, 1, ['test-delivery']);
  const later = b.preview(order.orderId);
  assert.deepEqual(later.calculation.lines.map(line => line.kind), ['item', 'order-charge']); assert(!later.calculation.lines.some(line => line.id === 'charge:test-service'), 'the first charge is not billed twice');
  assert.equal(later.calculation.totals.payablePaise, 21526 + 3000 + 150);
  assert.equal(issued(b.issue(order.orderId)).invoices[0].payablePaise, 24676);
  assert.throws(() => b.preview(order.orderId), code('ORDER_NOT_BILLABLE'));
});

test('a seated party is billed by table, and its unpaid invoice keeps the table unsettled', () => {
  const b = billsFixture(), seated = mutateSession(b.db, b.config, b.owner.sessionToken, b.owner.csrfToken, randomUUID(), 'seat', { payload: { dayId: b.dayId, expectedGridVersion: tableGridVersion(b.db), expectedSettingsVersion: 2, expectedEffectiveSettingsVersion: 2, tableIds: ['a'], guests: 2, assignedStaffId: null, confirmed: true }, approvalToken: null }, b.ctx);
  const selection = { expectedVersion: 2, expectedSettingsVersion: 2, itemId: 'test-biryani', variantId: 'test-full', expectedUnitPricePaise: 18000, quantity: 2, optionIds: ['test-mild', 'test-egg'], chargeIds: [], note: 'TEST note' };
  const order = mutateOrder(b.db, b.config, b.owner.sessionToken, b.owner.csrfToken, randomUUID(), 'create', { payload: { dayId: b.dayId, expectedSettingsVersion: 2, expectedSessionId: seated.sessionId, expectedSessionVersion: currentSessionRoot(b.db, seated.sessionId).version, kind: 'dine-in', source: 'counter', sourceReference: null, meta: emptyOrderMeta(), additions: [{ intentId: randomUUID(), selection }], orderChargeIds: [], expectedCatalogueVersion: 2, hold: false, confirmed: true }, approvalToken: null }, b.ctx);
  assert.equal(b.preview(order.orderId).destination, 'Table: TEST Table A');
  const session = () => readSessionDetail(b.db, b.config, b.owner.sessionToken, seated.sessionId, undefined, b.ctx).work;
  assert.equal(session().unbilledQuantity, 2); assert.equal(session().balancePaise, 0);
  const result = issued(b.issue(order.orderId));
  assert.equal(session().unbilledQuantity, 0); assert.equal(session().balancePaise, 43050, 'until payment is recorded (P12) the balance blocks release');
  assert.match(jobText(b.db, result.printJobIds[0]), /Table: TEST Table A/);
  const cancelPreview = previewOrderCancellation(b.db, b.config, b.owner.sessionToken, b.owner.csrfToken, { operation: 'cancel-lines', payload: { ...b.base(order.orderId), changes: [{ lineId: b.detail(order.orderId).order.lines[0].id, quantity: 1 }], reason: 'TEST guest changed mind' } }, b.ctx);
  assert(cancelPreview.blockers.includes('Invoiced quantities require a financial correction.'));
  const wholePreview = previewOrderCancellation(b.db, b.config, b.owner.sessionToken, b.owner.csrfToken, { operation: 'cancel', payload: { ...b.base(order.orderId), reason: 'TEST guest left' } }, b.ctx);
  assert(wholePreview.blockers.length > 0, 'an invoiced order cannot simply be cancelled');
});

test('a draft shows what still needs approval and each split bill, and consumes nothing', () => {
  const b = billsFixture(), order = b.create(3), line = b.detail(order.orderId).order.lines[0].id, discount = { kind: 'fixed', amountPaise: 6000, reason: 'TEST complaint' };
  const split = [{ id: 'one', lines: [{ lineId: line, quantity: 1 }] }, { id: 'two', lines: [{ lineId: line, quantity: 2 }] }];
  const p = b.preview(order.orderId, { discount, split }); assert.equal(p.authority.requiresApproval, true);
  const grants = count(b.db, 'approval_grants');
  const draft = b.operation('print-draft', { orderId: order.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount, split, confirmed: true }) as Extract<BillingResult, { kind: 'draft-printed' }>;
  assert.deepEqual(draft.references, [`DRAFT/${order.reference}/1`, `DRAFT/${order.reference}/2`]);
  const texts = draft.printJobIds.map(id => jobText(b.db, id));
  assert.match(texts[0], /Bill 1 of 2/); assert.match(texts[1], /Bill 2 of 2/);
  for (const text of texts) { assert.match(text, /Discount needs owner approval/); assert.match(text, /TEST complaint/); assert(text.split('\n').every(row => row.length <= 32), 'fits the 32-column TEST printer'); }
  assert.equal(count(b.db, 'approval_grants'), grants); assert.equal(count(b.db, 'invoices'), 0); assert.equal(count(b.db, 'invoice_allocations'), 0);
});

test('an invoice is issued even when its receipt is not printed or the printer is not set up', () => {
  const b = billsFixture(), quiet = issued(b.issue(b.create().orderId, { print: false }));
  assert.deepEqual(quiet.printJobIds, []); assert.deepEqual(readInvoice(b.db, b.config, b.owner.sessionToken, quiet.invoices[0].id, b.ctx).printJobs, []);
  const later = b.operation('duplicate', { invoiceId: quiet.invoices[0].id, reason: 'TEST first paper copy', confirmed: true }) as Extract<BillingResult, { kind: 'duplicate-queued' }>;
  assert.equal(readInvoice(b.db, b.config, b.owner.sessionToken, quiet.invoices[0].id, b.ctx).printJobs[0].id, later.printJobId);
  const next = b.create(); b.save({ ...b.settings, printing: { ...b.settings.printing, counter: null } }, 2);
  const unrouted = issued(b.issue(next.orderId));
  const job = readPrintJob(b.db, unrouted.printJobIds[0]);
  assert.equal(job.state, 'pending'); assert.match(job.detail, /unconfigured/); assert.equal(job.paperStatus, 'unknown');
  assert.equal(count(b.db, 'invoices'), 2, 'printing never decides whether the sale is invoiced');
});

test('unregistered billing prints no registration or tax lines, and production refuses TEST billing writes', () => {
  const b = billsFixture(':memory:', '2026-10-25T10:00:00.000Z', { registration: 'unregistered' }), order = b.create();
  assert.equal(b.preview(order.orderId).issue.registration, 'unregistered');
  const text = jobText(b.db, issued(b.issue(order.orderId)).printJobIds[0]);
  assert.doesNotMatch(text, /Registration:|CGST|SGST|GSTIN/); assert.match(text, /TOTAL INR\s+410\.00/);
  const other = b.create(), p = b.preview(other.orderId);
  assert.throws(() => billingOperation(b.db, { ...b.config, environment: 'production' }, b.owner.sessionToken, b.owner.csrfToken, randomUUID(), 'issue', { payload: { orderId: other.orderId, expectedVersion: p.orderVersion, previewToken: p.calculation.token, discount: null, split: null, particulars: b.standard, print: true, confirmed: true }, approvalToken: null }, b.ctx), code('ACTIVATION_REQUIRED'));
});
