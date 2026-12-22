import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import type { BillingResult, InvoiceDetail, InvoiceList } from '../shared/billing-contracts';
import { formatPaise } from '../shared/money';
import { api, ApiError } from './api';
import { Modal } from './modal';
import { CorrectionDialog } from './correction-dialog';
import { PaymentDialog, SettlementBadge } from './payment-dialog';
import { PaymentReviewPanel } from './payment-review';

type Intent = { payload: { invoiceId: string; reason: string; confirmed: true }; key: string };
// An unconfirmed duplicate request is kept per staff account for this tab and retried unchanged.
const heldDuplicates = new Map<string, Intent>();
const money = (paise: number) => `INR ${formatPaise(paise)}`;
const when = (at: string) => new Date(at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
const printLabels: Record<string, string> = { pending: 'Pending delivery', sending: 'Sending', 'adapter-accepted': 'Adapter accepted', failed: 'Failed before transmission', uncertain: 'Uncertain — review in Kitchen', 'manually-resolved': 'Manually resolved' };

export function BillsScreen({ session, connected, visible, onSessionChanged, onActivity }: { session: SessionView; connected: boolean; visible: boolean; onSessionChanged: () => void; onActivity: (state: { dirty: boolean; busy: boolean }) => void }) {
  const [list, setList] = useState<InvoiceList | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [fields, setFields] = useState<Record<string, string>>({});
  const [query, setQuery] = useState(''), [day, setDay] = useState(''), [status, setStatus] = useState('all'), [applied, setApplied] = useState({ query: '', day: '', status: 'all' });
  const [section, setSection] = useState<'invoices' | 'payments'>('invoices'), [paying, setPaying] = useState<string | null>(null), [correcting, setCorrecting] = useState<string | null>(null), [paidVersion, setPaidVersion] = useState(0), [reviewing, setReviewing] = useState({ dirty: false, busy: false });
  const [detail, setDetail] = useState<InvoiceDetail | null>(null), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [attempt, setAttempt] = useState<Intent | null>(heldDuplicates.get(session.staff.id) ?? null);
  // The row button is disabled while the invoice loads, so focus is returned to it explicitly on close.
  const latch = useRef(false), alert = useRef<HTMLDivElement>(null), opener = useRef<HTMLElement | null>(null);
  const filtered = !!(applied.query || applied.day || applied.status !== 'all');
  const clearFilters = () => { setQuery(''); setDay(''); setStatus('all'); void load({ query: '', day: '', status: 'all' }); };

  function report(caught: unknown) {
    if (caught instanceof ApiError) { setFields(caught.fieldErrors); if ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED') onSessionChanged(); }
    setError(caught instanceof TypeError ? 'The local service could not confirm this action. Reconnect and review.' : caught instanceof Error ? caught.message : 'The local service could not confirm this action.');
    requestAnimationFrame(() => (document.querySelector<HTMLElement>('.rms-modal[open] [role=alert]') ?? alert.current)?.focus());
  }
  async function load(filter = applied, before?: number) {
    setLoading(true); setError('');
    try { const next = await api.invoices({ query: filter.query.trim() || undefined, tradingDate: filter.day || undefined, status: filter.status, before }); setList(previous => before && previous ? { ...next, invoices: [...previous.invoices, ...next.invoices] } : next); setApplied(filter); }
    catch (caught) { report(caught); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => { onActivity({ dirty: (!!detail && (!!reason || confirmed)) || !!paying || !!correcting || reviewing.dirty, busy: busy || !!attempt || reviewing.busy }); }, [detail, reason, confirmed, busy, attempt, paying, correcting, reviewing, onActivity]);
  useEffect(() => {
    const update = () => { if (visible && connected && !detail && !latch.current) void load(); };
    window.addEventListener('rms:orders-changed', update); window.addEventListener('rms:kitchen-changed', update);
    return () => { window.removeEventListener('rms:orders-changed', update); window.removeEventListener('rms:kitchen-changed', update); };
  }, [visible, connected, detail, applied]);
  useEffect(() => { if (visible && list && !detail) void load(); }, [visible]);

  async function open(id: string) {
    if (latch.current) return; opener.current = document.activeElement as HTMLElement | null; latch.current = true; setBusy(true); setError(''); setNotice('');
    try { setDetail(await api.invoice(id)); setReason(''); setConfirmed(false); setFields({}); } catch (caught) { report(caught); } finally { latch.current = false; setBusy(false); }
  }
  async function send(intent: Intent) {
    heldDuplicates.set(session.staff.id, intent);
    try {
      const result = await api.billingWrite('duplicate', intent.payload, null, session.csrfToken, intent.key) as Extract<BillingResult, { kind: 'duplicate-queued' }>;
      heldDuplicates.delete(session.staff.id); setAttempt(null); setReason(''); setConfirmed(false);
      setNotice(`Duplicate of ${result.number} queued for the counter printer. It is marked DUPLICATE; paper status is unknown.`);
      setDetail(await api.invoice(intent.payload.invoiceId));
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status >= 500 || attempt?.key === intent.key) { setAttempt(intent); setError('Duplicate not confirmed. The original request is held; check its outcome or retry it unchanged so only one copy is queued.'); if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged(); }
      else { heldDuplicates.delete(session.staff.id); setAttempt(null); report(caught); }
    }
  }
  async function duplicate() {
    if (!detail || !confirmed || latch.current || !connected) return;
    latch.current = true; setBusy(true); setError(''); setNotice('');
    try { await send({ payload: { invoiceId: detail.id, reason: reason.trim(), confirmed: true }, key: crypto.randomUUID() }); } finally { latch.current = false; setBusy(false); }
  }
  async function retry() { if (!attempt || latch.current || !connected) return; latch.current = true; setBusy(true); setError(''); try { await send(attempt); } finally { latch.current = false; setBusy(false); } }
  async function outcome() {
    if (!attempt || latch.current || !connected) return; latch.current = true; setBusy(true);
    try { const found = await api.billingOutcome(attempt.key); if (found?.kind === 'duplicate-queued') { heldDuplicates.delete(session.staff.id); setAttempt(null); setNotice(`Duplicate of ${found.number} was queued. Paper status is unknown.`); setDetail(await api.invoice(found.invoiceId)); } else setError('No queued duplicate was found for this request yet. Keep it and retry unchanged.'); }
    catch (caught) { report(caught); } finally { latch.current = false; setBusy(false); }
  }
  function close() { if (busy) return; if (!attempt && (reason || confirmed) && !window.confirm('Close and discard this duplicate request?')) return; setDetail(null); if (!attempt) { setReason(''); setConfirmed(false); } setError(''); requestAnimationFrame(() => { if (opener.current?.isConnected) opener.current.focus(); }); }

  const correct = (id: string) => { if (!detail && !paying) opener.current = document.activeElement as HTMLElement | null; setDetail(null); setPaying(null); setReason(''); setConfirmed(false); setError(''); setNotice(''); setCorrecting(id); };
  const payment = <><CorrectionDialog invoiceId={correcting} session={session} connected={connected} onSessionChanged={onSessionChanged} onClose={() => { setCorrecting(null); if (opener.current?.isConnected) requestAnimationFrame(() => opener.current?.focus()); }} onChanged={() => { setPaidVersion(version => version + 1); void load(); }} /><PaymentDialog invoiceId={paying} onCorrections={correct} session={session} connected={connected} onSessionChanged={onSessionChanged} onClose={() => { setPaying(null); if (opener.current?.isConnected) requestAnimationFrame(() => opener.current?.focus()); }} onChanged={() => { setPaidVersion(version => version + 1); void load(); }} /></>;
  const pay = (id: string) => { if (!detail) opener.current = document.activeElement as HTMLElement | null; setDetail(null); setReason(''); setConfirmed(false); setError(''); setNotice(''); setPaying(id); };
  const tabs = <div className="payment-methods" role="group" aria-label="Bills sections"><button className="ab-chip" aria-pressed={section === 'invoices'} disabled={reviewing.busy} onClick={() => { if (reviewing.dirty && !window.confirm('Leave this section and discard what you typed?')) return; setReviewing({ dirty: false, busy: false }); setSection('invoices'); }}>Invoices</button><button className="ab-chip" aria-pressed={section === 'payments'} disabled={!!detail} onClick={() => setSection('payments')}>Payments to check</button></div>;
  if (section === 'payments') return <div className="bills-screen">{tabs}<PaymentReviewPanel session={session} connected={connected} visible={visible} version={paidVersion} onOpen={id => pay(id)} onCorrections={correct} onSessionChanged={onSessionChanged} onActivity={setReviewing} />{payment}</div>;
  return <section className="bills-screen" aria-label="Issued invoices" aria-busy={loading || busy}>
    {tabs}
    <div className="section-heading"><h2 className="ab-panel-title">Issued invoices</h2><button className="ab-btn" disabled={loading || busy || !connected} onClick={() => { void load(); }}>Reload invoices</button></div>
    <p>Invoices are issued from an order in POS. Issued invoices cannot be edited; reprints keep the original number and are marked DUPLICATE. An invoice is paid only when its confirmed payments cover it. Mistakes on an issued invoice are corrected with a credit note.</p>
    {!connected && <div className="ab-banner" role="status">Disconnected. The list may be out of date and duplicates cannot be queued. Reconnect and reload.</div>}
    {error && !detail && <div className="ab-banner staff-error" role="alert" ref={alert} tabIndex={-1}>{error}</div>}
    {notice && !detail && <p className="result-banner" role="status">{notice}</p>}
    {attempt && !detail && <div className="ab-banner"><strong>Unconfirmed duplicate · original request held</strong><div className="form-actions"><button className="ab-btn" disabled={busy || !connected} onClick={() => { void retry(); }}>Retry same duplicate</button><button className="ab-btn" disabled={busy || !connected} onClick={() => { void outcome(); }}>Check duplicate outcome</button></div></div>}
    <form className="ab-panel bills-filters" aria-label="Invoice filters" onSubmit={event => { event.preventDefault(); void load({ query, day, status }); }}>
      <div className="ab-field"><label htmlFor="bills-search">Invoice number or order reference</label><input id="bills-search" className="ab-input" maxLength={40} value={query} aria-invalid={!!fields.query} onChange={event => setQuery(event.target.value)} /></div>
      <div className="ab-field"><label htmlFor="bills-day">Business day</label><input id="bills-day" className="ab-input" type="date" value={day} aria-invalid={!!fields.tradingDate} onChange={event => setDay(event.target.value)} /></div>
      <div className="ab-field"><label htmlFor="bills-status">Payment status</label><select id="bills-status" className="ab-input" value={status} onChange={event => setStatus(event.target.value)}><option value="all">All</option><option value="outstanding">Balance due</option><option value="pending">UPI awaiting verification</option><option value="paid">Paid</option><option value="credited">With credit notes</option><option value="refund-due">Refund not finished</option></select></div>
      <div className="form-actions"><button className="ab-btn ab-btn--primary" type="submit" disabled={loading || !connected}>Apply filters</button><button className="ab-btn" type="button" disabled={loading || (!filtered && !query && !day && status === 'all')} onClick={clearFilters}>Clear filters</button></div>
    </form>
    <p role="status" className="bills-count">{loading ? 'Loading invoices…' : list ? `${list.invoices.length}${list.beforeOrdinal ? '+' : ''} invoice${list.invoices.length === 1 ? '' : 's'} shown${filtered ? ` · filtered${applied.query ? ` by “${applied.query}”` : ''}${applied.day ? ` on ${applied.day}` : ''}${applied.status !== 'all' ? ` · ${{ outstanding: 'balance due', pending: 'UPI awaiting verification', paid: 'paid', credited: 'with credit notes', 'refund-due': 'refund not finished' }[applied.status]}` : ''}` : ' · newest first'}` : ''}</p>
    {list && !list.invoices.length && !loading && <div className="ab-panel empty-panel"><p>{filtered ? 'No invoices match these filters.' : 'No invoices have been issued yet. Issue one from an order in POS.'}</p>{filtered && <button className="ab-btn" onClick={clearFilters}>Clear filters</button>}</div>}
    {!!list?.invoices.length && <div className="ab-panel bills-table"><table className="ab-table"><caption className="sr-live">Issued invoices, newest first</caption>
      <thead><tr><th scope="col">Invoice</th><th scope="col">Order</th><th scope="col">Table or takeaway</th><th scope="col">Issued</th><th scope="col" className="num">Amount</th><th scope="col">Status</th><th scope="col"><span className="sr-live">Action</span></th></tr></thead>
      <tbody>{list.invoices.map(invoice => <tr key={invoice.id}>
        <td data-label="Invoice"><strong className="bill-number">{invoice.number}</strong>{invoice.split && <span className="bill-part">Bill {invoice.split.index} of {invoice.split.count}</span>}{invoice.documentType === 'business' && <span className="bill-part">Business customer</span>}</td>
        <td data-label="Order">{invoice.orderReference}</td>
        <td data-label="Table or takeaway">{invoice.destination}</td>
        <td data-label="Issued">{when(invoice.issuedAt)}<span className="bill-part">{invoice.issuedBy}</span></td>
        <td data-label="Amount" className="num ab-money">{money(invoice.payablePaise)}{invoice.creditedPaise > 0 && <span className="bill-part">{money(invoice.creditedPaise)} credited</span>}{invoice.settlement === 'part-paid' && invoice.confirmedPaise > 0 && <span className="bill-part">{money(invoice.balancePaise)} due</span>}</td>
        <td data-label="Status"><span className="bill-badges"><SettlementBadge settlement={invoice.settlement} />{invoice.pendingPaise > 0 && <span className="ab-badge" data-tone="warning">UPI awaiting verification</span>}{invoice.refundDuePaise > 0 && <span className="ab-badge" data-tone="warning">Refund owed</span>}{invoice.origin === 'test' && <span className="ab-badge">TEST</span>}</span></td>
        <td data-label="Action"><span className="payment-row-actions">{invoice.balancePaise > 0 && <button className="ab-btn" disabled={busy || !connected} aria-label={`Take payment for ${invoice.number}`} onClick={() => pay(invoice.id)}>Take payment</button>}<button className="ab-btn" disabled={busy || !connected} aria-label={`View invoice ${invoice.number}`} onClick={() => { void open(invoice.id); }}>View invoice</button></span></td>
      </tr>)}</tbody></table></div>}
    {list?.beforeOrdinal && <button className="ab-btn" disabled={loading || busy} onClick={() => { void load(applied, list.beforeOrdinal!); }}>Earlier invoices</button>}

    <Modal open={!!detail} title={detail ? `Invoice ${detail.number}` : 'Invoice'} id="invoice-detail" busy={busy} wide focusDialog onClose={close}>
      {detail && <>
        <p id="invoice-detail-description">Issued {when(detail.issuedAt)} by {detail.issuedBy} · {detail.destination} · order {detail.orderReference}{detail.split ? ` · bill ${detail.split.index} of ${detail.split.count}` : ''}.</p>
        {error && <div className="ab-banner staff-error" role="alert" tabIndex={-1}>{error}</div>}
        {notice && <p className="result-banner" role="status">{notice}</p>}
        <div className="bill-due"><span>{detail.refundDuePaise ? 'Owed back to the customer' : 'Amount due'}</span><strong className="ab-money">{money(detail.refundDuePaise || detail.balancePaise)}</strong><SettlementBadge settlement={detail.settlement} />{detail.pendingPaise > 0 && <span className="ab-badge" data-tone="warning">UPI awaiting verification</span>}{detail.origin === 'test' && <span className="ab-badge">TEST · not for trading</span>}</div>
        <button className="ab-btn" disabled={busy || !!attempt || !connected} onClick={() => pay(detail.id)}>{detail.balancePaise ? 'Take payment' : 'View payments'}</button>
        <button className="ab-btn" disabled={busy || !!attempt || !connected} onClick={() => correct(detail.id)}>Credits and refunds</button>
        <h3 className="ab-panel-title">Invoice as issued</h3>
        <pre className="kitchen-output bill-output" aria-label={`Invoice ${detail.number} as issued`}>{detail.text}</pre>
        <h3 className="ab-panel-title">Print history</h3>
        {!detail.printJobs.length ? <p>No paper copy requested yet.</p> : <ul className="bill-history">{detail.printJobs.map(job => <li key={job.id}>{job.duplicate ? 'Duplicate' : 'Original'} · {printLabels[job.state] ?? job.state} · requested {when(job.requestedAt)}</li>)}</ul>}
        <p className="ab-muted">Delivery problems are reviewed in Kitchen › Print recovery. Paper status is never confirmed automatically.</p>
        <fieldset disabled={busy || !!attempt}>
          <legend>Print a duplicate</legend>
          <p>The copy is the stored invoice with the same number, items and amounts, marked DUPLICATE. It is not a new sale.</p>
          <details><summary>Duplicate preview</summary><pre className="kitchen-output bill-output" aria-label={`Duplicate of invoice ${detail.number}`}>{detail.duplicateText}</pre></details>
          <div className="ab-field"><label htmlFor="duplicate-reason">Reason for the duplicate</label><input id="duplicate-reason" className="ab-input" maxLength={500} value={reason} aria-invalid={!!fields.reason} aria-describedby="duplicate-reason-hint" onChange={event => { setReason(event.target.value); setConfirmed(false); }} /><p id="duplicate-reason-hint" className={fields.reason ? 'ab-error' : 'ab-muted'}>Required. At least 3 printable English characters; kept in the audit record.</p></div>
          <label className="catalogue-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />Print one copy marked DUPLICATE on the counter printer.</label>
        </fieldset>
        {attempt ? <div className="ab-banner"><strong>Unconfirmed duplicate · original request held</strong><div className="form-actions"><button className="ab-btn ab-btn--primary" disabled={busy || !connected} onClick={() => { void retry(); }}>Retry same duplicate</button><button className="ab-btn" disabled={busy || !connected} onClick={() => { void outcome(); }}>Check duplicate outcome</button><button className="ab-btn" disabled={busy} onClick={close}>Close and keep request held</button></div></div>
          : <div className="form-actions"><button className="ab-btn ab-btn--primary" disabled={busy || !connected || !confirmed || reason.trim().length < 3} onClick={() => { void duplicate(); }}>{busy ? 'Queuing…' : 'Print duplicate'}</button><button className="ab-btn" disabled={busy} onClick={close}>Close invoice</button></div>}
      </>}
    </Modal>
    {payment}
  </section>;
}
