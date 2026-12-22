import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import type { KitchenDocument, PrinterRoute, PrintJob, PrintState } from '../shared/kitchen-contracts.js';
import type { BillDocument } from '../shared/billing-contracts.js';
import type { CreditDocument } from '../shared/correction-contracts.js';
import { formatPaise } from '../shared/money.js';
export type PrintableDocument = KitchenDocument | BillDocument | CreditDocument;
import { transaction } from './db/database.js';
import { AppError } from './errors.js';

export const printCursor = (db: DatabaseSync) => Number(db.prepare('SELECT COALESCE(MAX(seq),0) n FROM print_events').get()!.n);
export const printEvent = (db: DatabaseSync, at: string) => db.prepare('INSERT INTO print_events(created_at) VALUES (?)').run(at);
export function printerRoute(settings: RestaurantSettings | null, role: 'kitchen' | 'counter'): PrinterRoute {
  return { role, mode: settings?.printing.mode ?? 'pending', label: settings?.printing[role] ?? null, columns: settings?.printing.paperColumns ?? 42, copies: role === 'kitchen' ? settings?.printing.kotCopies ?? 1 : settings?.printing.billCopies ?? 1, simulatedOutcome: settings?.printing.simulatedOutcome ?? 'accepted' };
}
/** Plain English thermal layout: wrapped text and right-aligned amounts, printable ASCII only. */
function writer(columns: number) {
  if (![32,42,48].includes(columns)) throw new AppError('PRINT_WIDTH', 422, 'Choose a supported print width.');
  const lines: string[] = [];
  const check = (value: string) => { if (!/^[\x20-\x7e]*$/.test(value)) throw new AppError('PRINT_CHARACTERS', 422, 'Correct unsupported printable characters before dispatch.'); };
  const add = (value: string) => {
    check(value);
    for (let remaining = value; remaining.length;) { const limit = remaining.length <= columns ? remaining.length : remaining.lastIndexOf(' ', columns); const end = limit > 0 ? limit : columns; lines.push(remaining.slice(0,end)); remaining = remaining.slice(end).trimStart(); }
  };
  const pair = (left: string, right: string) => { check(left); check(right); if (left.length + 1 + right.length <= columns) lines.push(left + ' '.repeat(columns - left.length - right.length) + right); else { add(left); lines.push(right.padStart(columns)); } };
  return { lines, add, pair, rule: () => lines.push('-'.repeat(columns)) };
}
export function renderKitchenDocument(document: KitchenDocument, columns: number, duplicate: boolean) {
  const { lines, add } = writer(columns);
  add('AL BAYT - TEST / TRAINING');
  if (duplicate) add('*** DUPLICATE - NOT A NEW KOT ***');
  add(document.kind === 'amendment' ? 'KOT AMENDMENT' : document.kind === 'test' ? 'TEST PRINTER DOCUMENT' : 'KITCHEN ORDER TICKET');
  add(document.reference); add('ID: '+document.id);
  if (document.originalReference) add('ORIGINAL: '+document.originalReference);
  add(document.destination); if (document.orderReference) add('Order: '+document.orderReference);
  add('Time: '+new Date(document.at).toLocaleString('en-GB', { timeZone:'Asia/Kolkata', hour12:false })+' IST'); add('Staff: '+document.actor);
  add('-'.repeat(columns));
  for (const item of document.items) {
    add((document.kind === 'amendment' ? (item.quantity ? 'REDUCE '+item.quantity : 'NOTE CHANGE')+' | ' : item.quantity+' x ')+item.name+' / '+item.variant);
    for (const modifier of item.modifiers) add('  + '+modifier);
    if (item.previousNote !== undefined) add('Previous note: '+(item.previousNote || 'None'));
    if (item.note) add('Note: '+item.note);
    if (item.prepared) add('Prepared loss/waste: '+item.wasteReason);
  }
  if (document.orderNote) add('Order note: '+document.orderNote);
  if (document.packing) add('Packing: '+document.packing);
  if (document.reason) add('Reason: '+document.reason);
  add('-'.repeat(columns)); add('TEST ONLY - Paper status unknown');
  return lines.join('\n')+'\n';
}
type Delivery = { attempts: number; detail: string; nextAttemptAt: string | null; attemptId: string | null };
function append(db: DatabaseSync, id: string, version: number, state: PrintState, at: string, actor: string, value: Delivery) {
  db.prepare('INSERT INTO print_revisions VALUES (?,?,?,?,?,?)').run(id,version,state,at,actor,JSON.stringify(value)); printEvent(db,at);
}
/** Draft bills and invoices are printed from their stored snapshot only: identity, references, lines, discount, tax breakup, rounding and total. */
export function renderBillDocument(document: BillDocument, columns: number, duplicate: boolean) {
  const { lines, add, pair, rule } = writer(columns), identity = document.identity, totals = document.totals;
  if (document.origin === 'test' || document.environment !== 'production') add('TEST - NOT FOR TRADING');
  if (duplicate) add('*** DUPLICATE - NOT A NEW SALE ***');
  add(document.kind === 'draft-bill' ? 'DRAFT BILL - NOT AN INVOICE' : 'INVOICE');
  add(identity.name); add(identity.address);
  if (identity.phone) add('Phone: '+identity.phone);
  if (identity.email) add(identity.email);
  if (identity.registration === 'registered' && identity.registrationNumber) add('Registration: '+identity.registrationNumber);
  rule();
  add(document.invoice ? 'Invoice: '+document.invoice.number : 'Draft: '+document.reference);
  add('Date: '+new Date(document.at).toLocaleString('en-GB', { timeZone:'Asia/Kolkata', hour12:false })+' IST');
  add('Order: '+document.orderReference); add(document.destination); add('Staff: '+document.actor);
  if (document.split) add(`Bill ${document.split.index} of ${document.split.count}`);
  if (document.particulars.type === 'business') { add('Bill to: '+document.particulars.legalName); add(document.particulars.address); add('GSTIN: '+document.particulars.gstin); }
  else if (document.particulars.customerName) add('Customer: '+document.particulars.customerName);
  rule();
  for (const line of document.lines) {
    if (line.kind === 'order-charge') { pair(line.name, formatPaise(line.grossPaise)); continue; }
    for (const part of line.parts) pair(part.kind === 'item' ? `${line.quantity} x ${line.name}` : `  + ${part.name}`, formatPaise(part.grossPaise));
  }
  rule();
  pair('Amount', formatPaise(totals.grossPaise));
  if (totals.discountPaise) { pair('Discount', '-'+formatPaise(totals.discountPaise)); if (document.discount) add('  '+document.discount.reason); if (document.discountNeedsApproval) add('  Discount needs owner approval'); }
  pair('Taxable value', formatPaise(totals.taxablePaise));
  for (const row of document.taxSummary) if (row.rateBps > 0) pair(`${row.componentLabel} ${(row.rateBps/100).toFixed(2)}%`, formatPaise(row.taxPaise));
  if (totals.roundingPaise) pair('Rounding', formatPaise(totals.roundingPaise));
  pair('TOTAL INR', formatPaise(totals.payablePaise));
  if (document.invoice) { pair('Amount due', formatPaise(totals.payablePaise)); add('Payment not recorded on this copy'); }
  rule();
  if (identity.receiptText) add(identity.receiptText);
  if (identity.halalText) add(identity.halalText);
  add('Paper status unknown');
  return lines.join('\n')+'\n';
}
export const isBillDocument = (document: PrintableDocument): document is BillDocument => document.kind === 'invoice' || document.kind === 'draft-bill';
/** A credit note reduces an invoice. It prints no payment or refund, because it proves neither. */
export function renderCreditDocument(document: CreditDocument, columns: number, duplicate: boolean) {
  const { lines, add, pair, rule } = writer(columns), identity = document.identity, totals = document.totals;
  if (document.origin === 'test' || document.environment !== 'production') add('TEST - NOT FOR TRADING');
  if (duplicate) add('*** DUPLICATE - NOT A NEW CREDIT ***');
  add('CREDIT NOTE'); add(identity.name); add(identity.address);
  if (identity.phone) add('Phone: '+identity.phone);
  if (identity.registration === 'registered' && identity.registrationNumber) add('Registration: '+identity.registrationNumber);
  rule();
  const when = (at: string) => new Date(at).toLocaleString('en-GB', { timeZone:'Asia/Kolkata', hour12:false })+' IST';
  add('Credit note: '+document.credit.number); add('Date: '+when(document.at)); add('Invoice: '+document.invoice.number); add('Invoice date: '+when(document.invoice.issuedAt));
  add('Order: '+document.orderReference); add('Staff: '+document.actor); add('Approved by: '+document.approver);
  if (document.particulars.type === 'business') { add('Credit to: '+document.particulars.legalName); add(document.particulars.address); add('GSTIN: '+document.particulars.gstin); }
  else if (document.particulars.customerName) add('Customer: '+document.particulars.customerName);
  add('Reason: '+document.reason); rule();
  for (const line of document.lines) pair(line.quantity ? `${line.quantity} x ${line.name}` : `Price reduction: ${line.name}`, formatPaise(line.taxablePaise));
  rule();
  pair('Taxable value', formatPaise(totals.taxablePaise));
  for (const row of document.taxSummary) if (row.rateBps > 0) pair(`${row.componentLabel} ${(row.rateBps/100).toFixed(2)}%`, formatPaise(row.taxPaise));
  if (totals.roundingPaise) pair('Rounding', formatPaise(totals.roundingPaise));
  pair('TOTAL CREDIT INR', formatPaise(totals.totalPaise));
  rule(); add('This reduces the invoice above. It is not proof that money was returned.'); add('Paper status unknown');
  return lines.join('\n')+'\n';
}
const renderDocument = (document: PrintableDocument, columns: number, duplicate: boolean) => document.kind === 'credit-note' ? renderCreditDocument(document, columns, duplicate) : isBillDocument(document) ? renderBillDocument(document, columns, duplicate) : renderKitchenDocument(document as KitchenDocument, columns, duplicate);
export function createPrintJobInTransaction(db: DatabaseSync, document: PrintableDocument, route: PrinterRoute, actorId: string, at: string, reason: string, duplicate = false) {
  if (!db.isTransaction) throw new Error('Print requests require a transaction.');
  const id = randomUUID(); const text = Array.from({ length:route.copies },(_,i)=>renderDocument(document,route.columns,duplicate || i>0)).join('\n');
  db.prepare('INSERT INTO print_jobs(id,document_id,created_at,actor_id,payload_json) VALUES (?,?,?,?,?)').run(id,document.id,at,actorId,JSON.stringify({ route,duplicate,text,reason }));
  append(db,id,1,'pending',at,actorId,{ attempts:0,detail:route.mode==='simulated' && route.label ? 'Queued for TEST simulator. Paper status unknown.' : 'Printer route is unconfigured or awaiting hardware verification. Review before delivery.',nextAttemptAt:null,attemptId:null }); return id;
}
export function readPrintJob(db: DatabaseSync, id: string): PrintJob {
  const row=db.prepare('SELECT j.*,d.payload_json document_json FROM print_jobs j JOIN kitchen_documents d ON d.id=j.document_id WHERE j.id=?').get(id);
  const revisions=db.prepare('SELECT r.*,COALESCE(s.login_id,s.display_name,r.actor) actor_label FROM print_revisions r LEFT JOIN staff s ON s.id=r.actor WHERE r.job_id=? ORDER BY r.version DESC LIMIT 20').all(id);
  if (!row || !revisions.length) throw new AppError('NOT_FOUND',404,'Print request not found.');
  const payload=JSON.parse(String(row.payload_json)), latest=revisions[0], delivery=JSON.parse(String(latest.payload_json)) as Delivery;
  return { id,document:JSON.parse(String(row.document_json)),...payload,requestedAt:String(row.created_at),requestedBy:String(row.actor_id),version:Number(latest.version),state:latest.state as PrintState,attempts:delivery.attempts,detail:delivery.detail,nextAttemptAt:delivery.nextAttemptAt,paperStatus:'unknown',history:revisions.map(r=>({version:Number(r.version),state:r.state as PrintState,at:String(r.created_at),actor:String(r.actor_label),detail:JSON.parse(String(r.payload_json)).detail})) };
}
export function manuallyResolvePrintInTransaction(db: DatabaseSync, job: PrintJob, at: string, actor: string, reason: string) {
  if (!db.isTransaction) throw new Error('Print resolution requires a transaction.');
  if (job.state==='sending' || job.state==='manually-resolved') throw new AppError('PRINT_STATE_CONFLICT',409,'Review the current print state before resolving it.');
  append(db,job.id,job.version+1,'manually-resolved',at,actor,{attempts:job.attempts,detail:reason.replace(/[.\s]+$/,'')+'. Physical output remains unverified.',nextAttemptAt:null,attemptId:null});
}
/** After a restore, unfinished requests may already be on paper. They are never sent automatically again. */
export function quarantinePrintsInTransaction(db: DatabaseSync, at: string, detail: string) {
  if (!db.isTransaction) throw new Error('Print quarantine requires a transaction.');
  const rows=db.prepare("SELECT j.id FROM print_jobs j JOIN print_revisions r ON r.job_id=j.id AND r.version=(SELECT MAX(v.version) FROM print_revisions v WHERE v.job_id=j.id) WHERE r.state IN ('pending','sending') OR (r.state='failed' AND json_extract(r.payload_json,'$.nextAttemptAt') IS NOT NULL)").all();
  for (const row of rows) { const job=readPrintJob(db,String(row.id)); append(db,job.id,job.version+1,'uncertain',at,'recovery',{attempts:job.attempts,detail,nextAttemptAt:null,attemptId:null}); }
  return rows.length;
}
export function recoverInterruptedPrints(db: DatabaseSync, at = new Date().toISOString()) {
  return transaction(db,()=>{
    const rows=db.prepare("SELECT j.id FROM print_jobs j JOIN print_revisions r ON r.job_id=j.id AND r.version=(SELECT MAX(v.version) FROM print_revisions v WHERE v.job_id=j.id) WHERE r.state='sending'").all();
    for (const row of rows) { const job=readPrintJob(db,String(row.id)); append(db,job.id,job.version+1,'uncertain',at,'delivery-service',{attempts:job.attempts,detail:'Service restarted after transmission may have begun. Review before any duplicate reprint.',nextAttemptAt:null,attemptId:null}); }
    return rows.length;
  });
}
export function claimPrintJob(db: DatabaseSync, config: Config, at = new Date().toISOString()) {
  if (config.printPaused || config.environment==='production' || config.maintenance) return null;
  return transaction(db,()=>{
    const row=db.prepare("SELECT j.id FROM print_jobs j JOIN print_revisions r ON r.job_id=j.id AND r.version=(SELECT MAX(v.version) FROM print_revisions v WHERE v.job_id=j.id) WHERE json_extract(j.payload_json,'$.route.mode')='simulated' AND json_extract(j.payload_json,'$.route.label') IS NOT NULL AND (r.state='pending' OR (r.state='failed' AND json_extract(r.payload_json,'$.attempts')<3 AND json_extract(r.payload_json,'$.nextAttemptAt')<=?)) ORDER BY j.ordinal LIMIT 1").get(at);
    if (!row) return null; const job=readPrintJob(db,String(row.id)), attemptId=randomUUID();
    append(db,job.id,job.version+1,'sending',at,'delivery-service',{attempts:job.attempts+1,detail:'TEST adapter attempt started; physical output is unknown.',nextAttemptAt:null,attemptId});
    return {job:readPrintJob(db,job.id),attemptId};
  });
}
export type AdapterResult = { state: 'adapter-accepted' | 'uncertain'; detail: string } | { state: 'failed'; definitelyNotTransmitted: true; detail: string };
export interface PrintAdapter { send(job: PrintJob): Promise<AdapterResult> }
export const simulatorAdapter: PrintAdapter = { async send(job) { return job.route.simulatedOutcome==='accepted' ? {state:'adapter-accepted',detail:'TEST simulator accepted bytes. This is not evidence of paper output.'} : job.route.simulatedOutcome==='definite-failure' ? {state:'failed',definitelyNotTransmitted:true,detail:'TEST disconnection before transmission. No bytes sent; bounded retry allowed.'} : {state:'uncertain',detail:'TEST timeout after possible transmission. Review paper before any duplicate reprint.'}; } };
export function finishPrintJob(db: DatabaseSync, id: string, attemptId: string, result: AdapterResult, at = new Date().toISOString()) {
  return transaction(db,()=>{
    const job=readPrintJob(db,id); const latest=db.prepare('SELECT payload_json FROM print_revisions WHERE job_id=? AND version=?').get(id,job.version)!;
    if (job.state!=='sending' || JSON.parse(String(latest.payload_json)).attemptId!==attemptId) throw new AppError('PRINT_ATTEMPT_CONFLICT',409,'The delivery attempt changed. Review its current state.');
    if (!['adapter-accepted','failed','uncertain'].includes(result.state)) throw new Error('Invalid adapter outcome.');
    const state=result.state==='failed' && result.definitelyNotTransmitted!==true ? 'uncertain':result.state;
    append(db,id,job.version+1,state,at,'delivery-service',{attempts:job.attempts,detail:state!==result.state?'Adapter did not prove a pre-transmission failure. Review before duplicate reprint.':result.detail.slice(0,500),nextAttemptAt:state==='failed' && job.attempts<3 ? new Date(Date.parse(at)+1000).toISOString():null,attemptId});
    return readPrintJob(db,id);
  });
}
