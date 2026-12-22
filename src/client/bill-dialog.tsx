import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import type { OrderDetail } from '../shared/order-contracts';
import type { BillingPreview, BillingResult, BillTotals, CalculatedLine, TaxSummaryRow, AppliedDiscount } from '../shared/billing-contracts';
import { formatPaise, parsePaise } from '../shared/money';
import { api, ApiError } from './api';
import { Modal } from './modal';

type Intent = { operation: 'issue' | 'print-draft'; payload: Record<string, unknown>; approvalToken: string | null; key: string };
type Discount = { kind: 'fixed'; amountPaise: number; reason: string } | { kind: 'percent'; basisPoints: number; reason: string } | null;
// An unconfirmed issue is kept per staff account for this tab, so it can be checked or retried unchanged after a lock.
const heldIssues = new Map<string, Intent>();
const money = (paise: number) => `INR ${formatPaise(paise)}`;
const rate = (bps: number) => `${(bps / 100).toFixed(2)}%`;

/** Draft review and final issue for the remaining (not yet invoiced) part of one saved order. */
export function BillDialog({ open, record, session, connected, onClose, onIssued, onSessionChanged }: { open: boolean; record: OrderDetail | null; session: SessionView; connected: boolean; onClose: () => void; onIssued: (result: Extract<BillingResult, { kind: 'issued' }>) => void; onSessionChanged: () => void }) {
  const [preview, setPreview] = useState<BillingPreview | null>(null), [basis, setBasis] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [fields, setFields] = useState<Record<string, string>>({});
  const [discountKind, setDiscountKind] = useState<'none' | 'fixed' | 'percent'>('none'), [discountValue, setDiscountValue] = useState(''), [discountReason, setDiscountReason] = useState('');
  const [splitOn, setSplitOn] = useState(false), [bills, setBills] = useState(2), [placement, setPlacement] = useState<Record<string, number[]>>({});
  const [docType, setDocType] = useState<'standard' | 'business'>('standard'), [customerName, setCustomerName] = useState(''), [legalName, setLegalName] = useState(''), [address, setAddress] = useState(''), [gstin, setGstin] = useState('');
  const [printReceipt, setPrintReceipt] = useState(true), [confirmed, setConfirmed] = useState(false), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  const [attempt, setAttempt] = useState<Intent | null>(heldIssues.get(session.staff.id) ?? null);
  const latch = useRef(false);
  const lines = preview?.calculation.lines ?? [];

  // Every failure, including an unconfirmed issue, is brought into view: the dialog is long and its actions are at the bottom.
  useEffect(() => { if (error) document.querySelector<HTMLElement>('#bill-review [role=alert]')?.focus(); }, [error]);

  function report(caught: unknown) {
    if (caught instanceof ApiError) { setFields(caught.fieldErrors); if ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED') onSessionChanged(); }
    setError(caught instanceof TypeError ? 'The local service could not confirm this action. Reconnect and review.' : caught instanceof Error ? caught.message : 'The local service could not confirm this action.');
  }
  function discount(): Discount {
    if (discountKind === 'none') return null;
    try {
      if (discountKind === 'fixed') return { kind: 'fixed', amountPaise: parsePaise(discountValue), reason: discountReason.trim() };
      return { kind: 'percent', basisPoints: parsePaise(discountValue), reason: discountReason.trim() };
    } catch { throw Object.assign(new Error(discountKind === 'fixed' ? 'Enter the discount as an amount in INR with at most two decimal places.' : 'Enter the discount as a percentage with at most two decimal places.'), { field: 'discount' }); }
  }
  function plan() {
    if (!splitOn) return null;
    const children = Array.from({ length: bills }, (_, index) => ({ id: `bill-${index + 1}`, lines: lines.filter(line => (placement[line.id]?.[index] ?? 0) > 0).map(line => ({ lineId: line.id, quantity: placement[line.id][index] })) }));
    if (lines.some(line => unplaced(line) !== 0)) throw new Error('Place every quantity on exactly one bill before recalculating.');
    if (children.some(child => !child.lines.length)) throw new Error('Each bill in the split needs at least one item.');
    return children;
  }
  const unplaced = (line: CalculatedLine) => line.quantity - (placement[line.id] ?? []).reduce((sum, n) => sum + (Number.isInteger(n) ? n : 0), 0);
  const inputs = () => JSON.stringify({ discountKind, discountValue, discountReason, splitOn, bills, placement: splitOn ? placement : null });
  const stale = !!preview && basis !== inputs();

  async function calculate(first = false) {
    if (!record || latch.current || !connected) return;
    let body;
    try { body = { orderId: record.order.id, expectedVersion: record.order.version, discount: first ? null : discount(), split: first ? null : plan() }; }
    catch (caught) { setFields((caught as { field?: string }).field ? { discount: (caught as Error).message } : {}); setError((caught as Error).message); return; }
    latch.current = true; setBusy(true); setError(''); setFields({});
    try { const next = await api.billingPreview(body, session.csrfToken); setPreview(next); setBasis(first ? JSON.stringify({ discountKind: 'none', discountValue: '', discountReason: '', splitOn: false, bills: 2, placement: null }) : inputs()); setConfirmed(false); }
    catch (caught) { report(caught); } finally { latch.current = false; setBusy(false); }
  }
  useEffect(() => {
    if (!open) return;
    setNotice(''); setError(''); setFields({}); setConfirmed(false); setPassword('');
    if (!heldIssues.get(session.staff.id)) { setPreview(null); setDiscountKind('none'); setDiscountValue(''); setDiscountReason(''); setSplitOn(false); setBills(2); setPlacement({}); setDocType('standard'); setCustomerName(''); setLegalName(''); setAddress(''); setGstin(''); setPrintReceipt(true); void calculate(true); }
  }, [open]);

  function startSplit(on: boolean) { setSplitOn(on); if (on) setPlacement(Object.fromEntries(lines.map(line => [line.id, Array.from({ length: bills }, (_, i) => i === 0 ? line.quantity : 0)]))); setConfirmed(false); }
  function resize(count: number) { setBills(count); setPlacement(previous => Object.fromEntries(Object.entries(previous).map(([id, values]) => { const kept = values.slice(0, count); kept[0] = (kept[0] ?? 0) + values.slice(count).reduce((sum, n) => sum + n, 0); while (kept.length < count) kept.push(0); return [id, kept]; }))); }
  function place(lineId: string, index: number, value: string) { setPlacement(previous => ({ ...previous, [lineId]: previous[lineId].map((n, i) => i === index ? (value === '' ? 0 : Math.max(0, Math.trunc(Number(value)) || 0)) : n) })); }

  function particulars() { return docType === 'business' ? { type: 'business', legalName: legalName.trim(), address: address.trim(), gstin: gstin.trim().toUpperCase() } : { type: 'standard', customerName: customerName.trim() || null }; }
  async function finish(result: BillingResult) {
    heldIssues.delete(session.staff.id); setAttempt(null); setPassword('');
    if (result.kind === 'issued') { onIssued(result); return; }
    if (result.kind === 'draft-printed') setNotice(`Draft bill queued for the counter printer: ${result.references.join(', ')}. No invoice number was used. Paper status is unknown.`);
  }
  async function send(intent: Intent) {
    if (intent.operation === 'issue') heldIssues.set(session.staff.id, intent);
    try { await finish(await api.billingWrite(intent.operation, intent.payload, intent.approvalToken, session.csrfToken, intent.key)); }
    catch (caught) {
      if (intent.operation === 'issue' && (!(caught instanceof ApiError) || caught.status >= 500 || attempt?.key === intent.key)) {
        setAttempt(intent); if (caught instanceof ApiError && ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED')) onSessionChanged();
        setError('Invoice issue not confirmed. The original request is held unchanged. Check its outcome or retry the same request; do not start a new one.');
      } else { heldIssues.delete(session.staff.id); setAttempt(null); report(caught); if (caught instanceof ApiError && caught.status === 409) setBasis(''); }
    }
  }
  async function run(operation: 'issue' | 'print-draft') {
    if (!preview || stale || latch.current || !connected) return;
    latch.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const payload: Record<string, unknown> = { orderId: preview.orderId, expectedVersion: preview.orderVersion, previewToken: preview.calculation.token, discount: discount(), split: plan(), confirmed: true };
      let approvalToken: string | null = null;
      if (operation === 'issue') {
        Object.assign(payload, { particulars: particulars(), print: printReceipt });
        if (preview.authority.requiresApproval) { approvalToken = (await api.approve(approver, password, preview.authority.binding!, session.csrfToken)).approvalToken; setPassword(''); }
      }
      await send({ operation, payload, approvalToken, key: crypto.randomUUID() });
    } catch (caught) { report(caught); } finally { setPassword(''); latch.current = false; setBusy(false); }
  }
  async function retry() { if (!attempt || latch.current || !connected) return; latch.current = true; setBusy(true); setError(''); try { await send(attempt); } finally { latch.current = false; setBusy(false); } }
  async function checkOutcome() {
    if (!attempt || latch.current || !connected) return; latch.current = true; setBusy(true);
    try { const found = await api.billingOutcome(attempt.key); if (found) await finish(found); else setError('No issued invoice was found for this request yet. Keep it and retry the same request.'); }
    catch (caught) { report(caught); } finally { latch.current = false; setBusy(false); }
  }

  const registered = preview?.issue.registration === 'registered';
  const issueBlocked = !preview || stale || busy || !connected || !confirmed || !preview.issue.available || (preview.authority.requiresApproval && (!approver.trim() || !password));
  return <Modal open={open} title="Review bill" id="bill-review" busy={busy} wide focusDialog onClose={() => { if (!attempt) onClose(); }}>
    <p id="bill-review-description">{record?.order.reference} · {preview?.destination ?? 'Checking the saved order'}. Amounts are calculated by the local service from the saved order. Only items not yet invoiced are included.</p>
    {error && <div className="ab-banner staff-error" role="alert" tabIndex={-1}>{error}</div>}
    {notice && <p className="result-banner" role="status">{notice}</p>}
    {busy && <p role="status">{attempt ? 'Checking the held request…' : 'Waiting for the local service…'}</p>}
    {!connected && <p className="ab-banner">Disconnected. Nothing can be issued or printed until the local service reconnects.</p>}
    {attempt && <div className="ab-banner"><strong>Unconfirmed invoice issue · original request held</strong><div className="form-actions"><button className="ab-btn ab-btn--primary" disabled={busy || !connected} onClick={() => { void retry(); }}>Retry same issue</button><button className="ab-btn" disabled={busy || !connected} onClick={() => { void checkOutcome(); }}>Check issue outcome</button></div></div>}
    <div className="bill-layout"><div className="bill-document">
    {!preview && !error && <p className="ab-muted">Calculating the bill from the saved order…</p>}
    {preview && <>
      <p className="bill-state" data-kind="draft">Draft bill · not an invoice{preview.calculation.origin === 'test' ? ' · TEST tax settings' : ''}</p>
      {!!preview.invoices.length && <section className="bill-linked" aria-label="Invoices already issued for this order"><h3 className="ab-panel-title">Already invoiced on this order</h3>{preview.invoices.map(invoice => <p key={invoice.id}>{invoice.number} · {money(invoice.payablePaise)} · {invoice.settlement === 'paid' ? 'Paid' : `${money(invoice.balancePaise)} due`}</p>)}<p className="ab-muted">This draft covers only items added since.</p></section>}
      {(preview.split?.children ?? [null]).map((child, index, all) => <BillBody key={child?.id ?? 'bill'} title={child ? `Bill ${index + 1} of ${all.length}` : 'Bill'} lines={child?.lines ?? preview.calculation.lines} taxSummary={child?.taxSummary ?? preview.calculation.taxSummary} totals={child?.totals ?? preview.calculation.totals} discount={preview.calculation.discount} />)}
      {preview.split && <p className="bill-split-total">Split bills together: <strong className="ab-money">{money(preview.split.children.reduce((sum, child) => sum + child.totals.payablePaise, 0))}</strong> · whole bill {money(preview.calculation.totals.payablePaise)}</p>}
      {stale && <p className="ab-banner" role="status">You changed the discount or split. Recalculate before printing or issuing.</p>}
    </>}
    </div><div className="bill-controls">
    <fieldset disabled={busy || !!attempt || !preview}>
      <legend>Discount</legend>
      <div className="form-grid">
        <div className="ab-field"><label htmlFor="bill-discount-kind">Discount type</label><select id="bill-discount-kind" className="ab-input" value={discountKind} onChange={event => { setDiscountKind(event.target.value as typeof discountKind); setConfirmed(false); }}><option value="none">No discount</option><option value="fixed">Fixed amount (INR)</option><option value="percent">Percentage of items and extras</option></select></div>
        {discountKind !== 'none' && <><div className="ab-field"><label htmlFor="bill-discount-value">{discountKind === 'fixed' ? 'Discount amount (INR)' : 'Discount percentage'}</label><input id="bill-discount-value" className="ab-input" inputMode="decimal" value={discountValue} aria-invalid={!!fields.discount || !!fields['discount.amountPaise'] || !!fields['discount.basisPoints']} aria-describedby="bill-discount-hint" onChange={event => { setDiscountValue(event.target.value); setConfirmed(false); }} /><p id="bill-discount-hint" className={fields.discount ? 'ab-error' : 'ab-muted'}>{fields.discount ?? 'At most two decimal places. Charges such as packaging are not discounted.'}</p></div>
          <div className="ab-field"><label htmlFor="bill-discount-reason">Discount reason</label><input id="bill-discount-reason" className="ab-input" maxLength={500} value={discountReason} aria-invalid={!!fields['discount.reason']} aria-describedby="bill-discount-reason-hint" onChange={event => { setDiscountReason(event.target.value); setConfirmed(false); }} /><p id="bill-discount-reason-hint" className={fields['discount.reason'] ? 'ab-error' : 'ab-muted'}>Required. At least 3 printable English characters.</p></div></>}
      </div>
    </fieldset>
    <fieldset disabled={busy || !!attempt || !preview}>
      <legend>Split by item</legend>
      <label className="catalogue-check"><input type="checkbox" checked={splitOn} onChange={event => startSplit(event.target.checked)} />Split this bill by item quantity</label>
      {splitOn && <>
        <div className="ab-field"><label htmlFor="bill-split-count">Number of bills</label><select id="bill-split-count" className="ab-input" value={bills} onChange={event => resize(Number(event.target.value))}>{[2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n} bills</option>)}</select></div>
        {lines.map(line => <fieldset className="bill-split-line" key={line.id}><legend>{line.name} · {line.quantity} {line.kind === 'order-charge' ? 'charge' : line.quantity === 1 ? 'item' : 'items'}</legend><div className="bill-split-grid">{Array.from({ length: bills }, (_, index) => <div className="ab-field" key={index}><label htmlFor={`split-${line.id}-${index}`}>Bill {index + 1}</label><input id={`split-${line.id}-${index}`} className="ab-input" type="number" min="0" max={line.quantity} step="1" value={placement[line.id]?.[index] ?? 0} onChange={event => place(line.id, index, event.target.value)} /></div>)}</div><span className="ab-badge" data-tone={unplaced(line) === 0 ? 'success' : 'warning'}>{unplaced(line) === 0 ? 'All placed' : unplaced(line) > 0 ? `${unplaced(line)} not placed` : `${-unplaced(line)} too many`}</span></fieldset>)}
      </>}
      <button className="ab-btn" disabled={!connected || busy || !!attempt} onClick={() => { void calculate(); }}>Recalculate bill</button>
    </fieldset>
    {preview?.authority.requiresApproval && !stale && <fieldset disabled={busy || !!attempt}><legend>Owner approval for this discount</legend><p>{preview.authority.reason} Approval is used once, when the invoice is issued. A draft can be printed without it and is marked as awaiting approval.</p><div className="form-grid"><div className="ab-field"><label htmlFor="bill-approver">Approving owner staff ID</label><input id="bill-approver" className="ab-input" autoComplete="off" value={approver} onChange={event => setApprover(event.target.value)} /></div><div className="ab-field"><label htmlFor="bill-password">Approving owner password</label><input id="bill-password" className="ab-input" type="password" autoComplete="off" value={password} onChange={event => setPassword(event.target.value)} /></div></div></fieldset>}
    <fieldset disabled={busy || !!attempt || !preview}>
      <legend>Invoice details</legend>
      <div className="ab-field"><label htmlFor="bill-doc-type">Invoice type</label><select id="bill-doc-type" className="ab-input" value={docType} aria-describedby="bill-doc-type-hint" onChange={event => { setDocType(event.target.value as typeof docType); setConfirmed(false); }}><option value="standard">Standard</option><option value="business" disabled={!registered}>Business customer with registration number</option></select><p id="bill-doc-type-hint" className="ab-muted">{registered ? 'Business invoices need the customer’s legal name, address and registration number. The number’s format is checked; it is not verified with any authority.' : 'Business invoices need registered billing in Settings › Tax.'}</p></div>
      {docType === 'standard' ? <div className="ab-field"><label htmlFor="bill-customer">Customer name on invoice (optional)</label><input id="bill-customer" className="ab-input" maxLength={80} value={customerName} aria-invalid={!!fields['particulars.customerName']} aria-describedby="bill-customer-hint" onChange={event => setCustomerName(event.target.value)} /><p id="bill-customer-hint" className={fields['particulars.customerName'] ? 'ab-error' : 'ab-muted'}>Leave empty for an anonymous sale. Printable English characters only.</p></div>
        : <div className="form-grid">
          <div className="ab-field"><label htmlFor="bill-legal-name">Customer legal name</label><input id="bill-legal-name" className="ab-input" maxLength={120} value={legalName} aria-invalid={!!fields['particulars.legalName']} aria-describedby="bill-legal-name-hint" onChange={event => setLegalName(event.target.value)} /><p id="bill-legal-name-hint" className={fields['particulars.legalName'] ? 'ab-error' : 'ab-muted'}>Required, up to 120 printable English characters.</p></div>
          <div className="ab-field"><label htmlFor="bill-address">Customer address</label><input id="bill-address" className="ab-input" maxLength={300} value={address} aria-invalid={!!fields['particulars.address']} aria-describedby="bill-address-hint" onChange={event => setAddress(event.target.value)} /><p id="bill-address-hint" className={fields['particulars.address'] ? 'ab-error' : 'ab-muted'}>Required, up to 300 printable English characters.</p></div>
          <div className="ab-field"><label htmlFor="bill-gstin">Customer registration number (GSTIN)</label><input id="bill-gstin" className="ab-input" maxLength={15} value={gstin} aria-invalid={!!fields['particulars.gstin']} aria-describedby="bill-gstin-hint" onChange={event => setGstin(event.target.value.toUpperCase())} /><p id="bill-gstin-hint" className={fields['particulars.gstin'] ? 'ab-error' : 'ab-muted'}>{fields['particulars.gstin'] ?? '15 capital letters and digits.'}</p></div>
        </div>}
      {preview && !preview.issue.available && <p className="ab-banner">{preview.issue.reason} Draft bills can still be printed.</p>}
      <label className="catalogue-check"><input type="checkbox" checked={printReceipt} onChange={event => setPrintReceipt(event.target.checked)} />Print the invoice on the counter printer</label>
      <label className="catalogue-check"><input type="checkbox" checked={confirmed} disabled={!preview || stale || !preview.issue.available} onChange={event => setConfirmed(event.target.checked)} />I reviewed this bill. Issuing uses the next invoice number and cannot be undone or edited.</label>
    </fieldset>
    <div className="form-actions">
      <button className="ab-btn" disabled={!preview || stale || busy || !connected || !!attempt} onClick={() => { void run('print-draft'); }}>Print draft bill</button>
      <button className="ab-btn ab-btn--primary" disabled={issueBlocked || !!attempt} onClick={() => { void run('issue'); }}>{preview?.split ? `Issue ${preview.split.children.length} invoices` : 'Issue invoice'}</button>
      <button className="ab-btn" disabled={busy || !!attempt} onClick={onClose}>Close bill review</button>
    </div>
    </div></div>
  </Modal>;
}

function BillBody({ title, lines, taxSummary, totals, discount }: { title: string; lines: CalculatedLine[]; taxSummary: TaxSummaryRow[]; totals: BillTotals; discount: AppliedDiscount | null }) {
  return <section className="bill-preview" aria-label={title}>
    <h3 className="ab-panel-title">{title}</h3>
    <table className="ab-table bill-lines"><caption className="sr-live">{title} items</caption>
      <thead><tr><th scope="col">Item</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Amount</th></tr></thead>
      <tbody>{lines.map(line => <tr key={line.id}><td><strong>{line.name}</strong>{line.parts.filter(part => part.kind !== 'item').map(part => <span className="bill-part" key={part.kind + part.id}>+ {part.name} · {money(part.grossPaise)}</span>)}</td><td className="num">{line.quantity}</td><td className="num">{money(line.grossPaise)}</td></tr>)}</tbody>
    </table>
    <dl className="bill-totals">
      <div><dt>Amount</dt><dd>{money(totals.grossPaise)}</dd></div>
      {totals.discountPaise > 0 && <div><dt>Discount{discount ? ` · ${discount.reason}` : ''}</dt><dd>−{money(totals.discountPaise)}</dd></div>}
      <div><dt>Taxable value</dt><dd>{money(totals.taxablePaise)}</dd></div>
      {taxSummary.filter(row => row.rateBps > 0).map(row => <div key={row.profileId + row.componentLabel}><dt>{row.componentLabel} {rate(row.rateBps)}</dt><dd>{money(row.taxPaise)}</dd></div>)}
      {totals.roundingPaise !== 0 && <div><dt>Rounding</dt><dd>{money(totals.roundingPaise)}</dd></div>}
      <div className="bill-total"><dt>Total</dt><dd>{money(totals.payablePaise)}</dd></div>
    </dl>
  </section>;
}
