import type { DatabaseSync } from 'node:sqlite';
import type { Config } from './config.js';
import type { CommandContext } from './db/commands.js';
import { AppError } from './errors.js';
import { allocatedQuantities, invoicedChargeIds, orderDependencies, orderRecord, recordOrderDependenciesInTransaction } from './orders.js';
import type { RefundEvent, RefundRecord, RefundState } from '../shared/correction-contracts.js';
import type { PaymentReview, UpiChannel } from '../shared/payment-contracts.js';

// Every figure below is derived from append-only rows. "i" is the invoices alias in the surrounding query.
const paymentState = '(SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1)';
const refundState = '(SELECT e.state FROM refund_events e WHERE e.refund_id=r.id ORDER BY e.version DESC LIMIT 1)';
/** Sum of an invoice's payments whose latest state is the given one. */
export const paidSql = (state: 'confirmed' | 'pending') => `(SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.invoice_id=i.id AND ${paymentState}='${state}')`;
export const creditedSql = '(SELECT COALESCE(SUM(c.total_paise),0) FROM credit_notes c WHERE c.invoice_id=i.id)';
/** Only completed refunds are money returned. */
export const refundedSql = `(SELECT COALESCE(SUM(r.amount_paise),0) FROM refunds r WHERE r.invoice_id=i.id AND ${refundState}='completed')`;
export const openRefundSql = `(SELECT COALESCE(SUM(r.amount_paise),0) FROM refunds r WHERE r.invoice_id=i.id AND ${refundState} NOT IN ('completed','withdrawn'))`;

export interface Position {
  invoiceId: string; orderId: string; number: string; ledgerVersion: number; payablePaise: number; creditedPaise: number; netInvoicePaise: number; confirmedPaise: number; refundedPaise: number; netReceivedPaise: number; pendingPaise: number;
  /** Still to collect. */ balancePaise: number; /** Held beyond what the invoice needs. */ refundDuePaise: number; openRefundPaise: number;
  /** What may still be recorded as a payment. */ availablePaise: number; /** Money that still has to go back: what is due, or what was already asked for if that is more. */ obligationPaise: number;
}
/** One invoice's money: issued less credits, against confirmed payments less completed refunds. Pending UPI and unfinished refunds change neither side. */
export function position(db: DatabaseSync, invoiceId: string): Position {
  const row = db.prepare(`SELECT i.order_id,i.number,i.payable_paise,${creditedSql} credited,${paidSql('confirmed')} confirmed,${paidSql('pending')} pending,${refundedSql} refunded,${openRefundSql} open_refunds,
    (SELECT COUNT(*) FROM payment_events e JOIN payments p ON p.id=e.payment_id WHERE p.invoice_id=i.id)+(SELECT COUNT(*) FROM credit_notes c WHERE c.invoice_id=i.id)+(SELECT COUNT(*) FROM refund_events e JOIN refunds r ON r.id=e.refund_id WHERE r.invoice_id=i.id) version FROM invoices i WHERE i.id=?`).get(invoiceId);
  if (!row) throw new AppError('NOT_FOUND', 404, 'Invoice not found.');
  const payablePaise = Number(row.payable_paise), creditedPaise = Number(row.credited), confirmedPaise = Number(row.confirmed), refundedPaise = Number(row.refunded), pendingPaise = Number(row.pending), openRefundPaise = Number(row.open_refunds);
  const netInvoicePaise = payablePaise - creditedPaise, netReceivedPaise = confirmedPaise - refundedPaise, balancePaise = Math.max(0, netInvoicePaise - netReceivedPaise), refundDuePaise = Math.max(0, netReceivedPaise - netInvoicePaise);
  return { invoiceId, orderId: String(row.order_id), number: String(row.number), ledgerVersion: Number(row.version), payablePaise, creditedPaise, netInvoicePaise, confirmedPaise, refundedPaise, netReceivedPaise, pendingPaise, balancePaise, refundDuePaise, openRefundPaise, availablePaise: Math.max(0, balancePaise - pendingPaise), obligationPaise: Math.max(refundDuePaise, openRefundPaise) };
}

const refundSql = `SELECT r.*,i.number invoice_number,o.reference order_reference,s.display_name requested_by,p.method payment_method,p.amount_paise payment_paise FROM refunds r JOIN payments p ON p.id=r.payment_id JOIN invoices i ON i.id=r.invoice_id JOIN orders o ON o.id=r.order_id JOIN staff s ON s.id=r.actor_id`;
function toRefund(db: DatabaseSync, row: Record<string, unknown>): RefundRecord {
  const history = db.prepare("SELECT e.*,s.display_name,a.display_name approver FROM refund_events e JOIN staff s ON s.id=e.actor_id LEFT JOIN staff a ON a.id=json_extract(e.payload_json,'$.approverId') WHERE e.refund_id=? ORDER BY e.version").all(String(row.id)).map((event): RefundEvent => {
    const detail = JSON.parse(String(event.payload_json)) as { note?: string | null; channel?: UpiChannel | null };
    return { version: Number(event.version), state: event.state as RefundState, at: String(event.created_at), by: String(event.display_name), note: detail.note ?? null, channel: detail.channel ?? null, reference: event.reference ? String(event.reference) : null, approver: event.approver ? String(event.approver) : null };
  });
  const last = history.at(-1)!, completed = history.find(event => event.state === 'completed') ?? null;
  return {
    id: String(row.id), invoiceId: String(row.invoice_id), invoiceNumber: String(row.invoice_number), orderId: String(row.order_id), orderReference: String(row.order_reference), paymentId: String(row.payment_id), paymentMethod: row.payment_method as RefundRecord['method'], paymentPaise: Number(row.payment_paise),
    method: row.method as RefundRecord['method'], destination: row.destination as RefundRecord['destination'], amountPaise: Number(row.amount_paise), reason: String(row.reason), state: last.state, version: last.version, failedAttempts: history.filter(event => event.state === 'failed').length, reference: completed?.reference ?? null,
    requestedAt: String(row.created_at), requestedBy: String(row.requested_by), approvedBy: history.find(event => event.state === 'approved')?.approver ?? null, completedAt: completed?.at ?? null, completedBy: completed?.by ?? null, history,
  };
}
export function refundRecord(db: DatabaseSync, id: string) { const row = db.prepare(`${refundSql} WHERE r.id=?`).get(id); if (!row) throw new AppError('NOT_FOUND', 404, 'Refund not found.'); return toRefund(db, row); }
export const invoiceRefunds = (db: DatabaseSync, invoiceId: string) => db.prepare(`${refundSql} WHERE r.invoice_id=? ORDER BY r.ordinal`).all(invoiceId).map(row => toRefund(db, row));
/** Refunds that still need somebody to act, oldest first, whichever day they were asked for. */
export const openRefunds = (db: DatabaseSync) => db.prepare(`${refundSql} WHERE ${refundState} NOT IN ('completed','withdrawn') ORDER BY r.ordinal`).all().map(row => toRefund(db, row));
/** Money held beyond an invoice for which no refund has been asked yet. */
export const refundsDue = (db: DatabaseSync): PaymentReview['refundsDue'] => db.prepare(`SELECT * FROM (SELECT i.id,i.ordinal,i.number,o.reference,${paidSql('confirmed')}-${refundedSql}-(i.payable_paise-${creditedSql})-${openRefundSql} due FROM invoices i JOIN orders o ON o.id=i.order_id) WHERE due>0 ORDER BY ordinal`).all().map(row => ({ invoiceId: String(row.id), invoiceNumber: String(row.number), orderReference: String(row.reference), duePaise: Number(row.due) }));
/** What was refunded, or is still being refunded, against one payment. */
export const claimedRefundPaise = (db: DatabaseSync, paymentId: string) => Number(db.prepare(`SELECT COALESCE(SUM(r.amount_paise),0) n FROM refunds r WHERE r.payment_id=? AND ${refundState}<>'withdrawn'`).get(paymentId)!.n);

/** Writes balances, obligations and every payment, credit and refund link to the order (and its table) in the caller's transaction. */
export function linkLedgerInTransaction(db: DatabaseSync, config: Config, orderId: string, command: CommandContext, action: string, reason: string, credited = false) {
  const deps = orderDependencies(db, orderId), order = orderRecord(db, orderId), work = deps.work;
  const ids = (table: 'payments' | 'credit_notes' | 'refunds') => db.prepare(`SELECT id FROM ${table} WHERE order_id=? ORDER BY ordinal`).all(orderId).map(row => String(row.id));
  const positions = new Map(work.invoices.map(invoice => [invoice.id, position(db, invoice.id)])), allocated = credited ? allocatedQuantities(db, orderId) : null;
  return recordOrderDependenciesInTransaction(db, config, orderId, order.version, deps.version, {
    ...work, payments: ids('payments'), adjustments: ids('credit_notes'), refunds: ids('refunds'),
    pendingPayments: Number(db.prepare(`SELECT COUNT(*) n FROM payments p WHERE p.order_id=? AND ${paymentState}='pending'`).get(orderId)!.n),
    refundPaise: [...positions.values()].reduce((sum, p) => sum + p.obligationPaise, 0),
    invoices: work.invoices.map(invoice => ({ ...invoice, balancePaise: positions.get(invoice.id)!.balancePaise })),
    ...(allocated ? { lineFacts: work.lineFacts.map(fact => ({ ...fact, allocatedQuantity: allocated.get(fact.lineId) ?? 0 })), orderChargesAllocated: invoicedChargeIds(db, orderId).size > 0 } : {}),
  }, command, { action, reason: reason.slice(0, 500), credited });
}
