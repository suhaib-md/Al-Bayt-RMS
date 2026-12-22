import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import { refundBinding, refundDestinations, withdrawBinding, type CreditNext, type CreditPreview, type CreditRequest, type InvoiceCorrections, type RefundDestination, type RefundRecord, type RefundState } from '../shared/correction-contracts';
import { upiChannels, type UpiChannel } from '../shared/payment-contracts';
import { formatPaise, parsePaise } from '../shared/money';
import { api } from './api';
import { Modal } from './modal';
import { Field, HeldRequest, methodLabel, OwnerApproval, paymentTime, SettlementBadge } from './payment-dialog';
import { usePaymentRequest, type LedgerResult, type PaymentIntent } from './payment-request';

const money = (paise: number) => `INR ${formatPaise(paise)}`;
const amount = (text: string) => { try { return parsePaise(text); } catch { return null; } };
const refundLabels: Record<RefundState, [string, string | undefined]> = { requested: ['Waiting for owner', 'warning'], approved: ['Approved · not returned yet', 'warning'], executing: ['Sent · not confirmed', 'warning'], failed: ['Failed · still owed', 'danger'], completed: ['Returned', 'success'], withdrawn: ['Withdrawn', undefined] };
const eventLabels: Record<RefundState, string> = { requested: 'Asked for', approved: 'Approved', executing: 'Marked as sent', failed: 'Failed', completed: 'Returned', withdrawn: 'Withdrawn' };
export const RefundBadge = ({ state }: { state: RefundState }) => <span className="ab-badge" data-tone={refundLabels[state][1]}>{refundLabels[state][0]}</span>;
type Kind = 'approve' | 'start' | 'complete' | 'fail' | 'withdraw';
type Action = { kind: Kind; refund: RefundRecord };

/** Credit notes and refunds for one issued invoice. They are separate records: a credit lowers the invoice, a refund returns money. */
export function CorrectionDialog({ invoiceId, session, connected, onClose, onChanged, onSessionChanged }: { invoiceId: string | null; session: SessionView; connected: boolean; onClose: () => void; onChanged: () => void; onSessionChanged: () => void }) {
  const [view, setView] = useState<InvoiceCorrections | null>(null), [loading, setLoading] = useState(false), [loadError, setLoadError] = useState(''), [notice, setNotice] = useState(''), [settled, setSettled] = useState(false);
  const [section, setSection] = useState<'credit' | 'refund'>('credit'), [action, setAction] = useState<Action | null>(null), [typed, setTyped] = useState(false), [form, setForm] = useState(0);
  const latest = useRef(0), seen = useRef<InvoiceCorrections | null>(null);
  const request = usePaymentRequest(session, connected, onSessionChanged, done), { busy, attempt } = request;

  async function load(id: string, own: boolean) {
    const ticket = ++latest.current; setLoading(true); setLoadError('');
    try {
      const next = await api.invoiceCorrections(id); if (ticket !== latest.current) return;
      const before = seen.current; seen.current = next; setView(next);
      if (!before) setSection(next.refundDuePaise > next.openRefundPaise || next.openRefundPaise > 0 ? 'refund' : 'credit');
      if (own || before?.ledgerVersion !== next.ledgerVersion) { setForm(value => value + 1); setAction(null); setTyped(false); }
      if (!own && before && before.ledgerVersion !== next.ledgerVersion) { setSettled(false); setNotice('This invoice changed on another device. Check the figures before continuing.'); }
    } catch (caught) { if (ticket === latest.current) { setLoadError('Credits and refunds could not be loaded. Nothing was changed.'); request.report(caught); } } finally { if (ticket === latest.current) setLoading(false); }
  }
  async function done(result: LedgerResult, _intent: PaymentIntent) {
    onChanged();
    if (result.kind === 'credit') { setSettled(!result.refundDuePaise); setNotice(`Credit note ${result.number} for ${money(result.totalPaise)} issued.${result.printJobId ? ' Print queued; paper status unknown.' : ''} ${result.refundDuePaise ? `No money was returned: ${money(result.refundDuePaise)} is now owed back to the customer.` : `Amount due ${money(result.balancePaise)}.`}`); if (result.refundDuePaise) setSection('refund'); }
    else if (result.kind === 'refund') {
      const text: Record<RefundState, string> = { requested: `Refund of ${money(result.amountPaise)} asked for. The owner has to approve it. Nothing is returned yet.`, approved: `Refund of ${money(result.amountPaise)} approved. Nothing is returned yet.`, executing: `Refund of ${money(result.amountPaise)} marked as sent. It counts as returned only once it is confirmed.`, failed: `Refund of ${money(result.amountPaise)} did not go through. It is still owed.`, completed: `Refund of ${money(result.amountPaise)} returned.${result.drawer === 'simulated' ? ' TEST drawer opening recorded.' : ''}${result.balancePaise ? ` The invoice has ${money(result.balancePaise)} due again.` : ''}`, withdrawn: `Refund of ${money(result.amountPaise)} withdrawn. Nothing was returned.${result.refundDuePaise ? ` ${money(result.refundDuePaise)} is still owed back.` : ''}` };
      setSettled(result.state === 'completed'); setNotice(text[result.state]); setSection('refund');
    } else { setSettled(false); setNotice('The held request was recorded.'); }
    if (invoiceId) await load(invoiceId, true);
  }
  useEffect(() => { seen.current = null; setView(null); setNotice(''); setAction(null); setTyped(false); request.clear(); if (invoiceId) void load(invoiceId, true); else latest.current++; }, [invoiceId]);
  useEffect(() => { if (request.error) document.querySelector<HTMLElement>('#correction-dialog [role=alert]')?.focus(); }, [request.error]);
  useEffect(() => { if (!invoiceId) return; const update = () => { if (!busy && connected) void load(invoiceId, false); }; window.addEventListener('rms:orders-changed', update); return () => window.removeEventListener('rms:orders-changed', update); }, [invoiceId, busy, connected]);

  function close() { if (busy) return; if (!attempt && (typed || action) && !window.confirm('Close without recording what you entered?')) return; onClose(); }
  const frozen = busy || !!attempt || loading || !connected, open = (kind: Kind, refund: RefundRecord) => { request.clear(); setNotice(''); setAction({ kind, refund }); };
  const switchTo = (value: typeof section) => { if (typed && value !== section && !window.confirm('Leave this form and discard what you typed?')) return; if (value !== section) { setTyped(false); setForm(current => current + 1); } request.clear(); setSection(value); };

  return <Modal open={!!invoiceId} title={view ? `Credits and refunds for ${view.invoice.number}` : 'Credits and refunds'} id="correction-dialog" busy={busy} wide focusDialog onClose={close}>{invoiceId && <>
    <p id="correction-dialog-description">{view ? `${view.invoice.destination} · order ${view.invoice.orderReference} · issued ${paymentTime(view.invoice.issuedAt)}.` : 'Loading the saved invoice…'} A credit note lowers what the invoice charges. A refund returns money. The issued invoice itself never changes.</p>
    {(request.error || loadError) && <div className="ab-banner staff-error" role="alert" tabIndex={-1}>{request.error || loadError}{loadError && <div className="form-actions"><button className="ab-btn" disabled={loading || !connected} onClick={() => { request.clear(); void load(invoiceId, true); }}>Load again</button></div>}</div>}
    {notice && <div className={settled ? 'result-banner' : 'ab-banner'} role="status">{notice}</div>}
    {busy && <p role="status">Waiting for the local service…</p>}
    {!connected && <p className="ab-banner">Disconnected. Nothing can be recorded until the local service reconnects.</p>}
    <HeldRequest request={request} connected={connected} />
    {view && <div className="bill-layout"><div className="bill-document">
      <div className="bill-due"><span>{view.refundDuePaise ? 'Owed back to the customer' : 'Amount due'}</span><strong className="ab-money">{money(view.refundDuePaise || view.balancePaise)}</strong><SettlementBadge settlement={view.invoice.settlement} />{view.invoice.origin === 'test' && <span className="ab-badge">TEST · not for trading</span>}</div>
      <dl className="bill-totals"><div><dt>Invoice total</dt><dd>{money(view.invoice.payablePaise)}</dd></div><div><dt>Credited</dt><dd>{money(view.invoice.creditedPaise)}</dd></div><div><dt>Invoice after credits</dt><dd>{money(view.netInvoicePaise)}</dd></div><div><dt>Received</dt><dd>{money(view.invoice.confirmedPaise)}</dd></div><div><dt>Returned to the customer</dt><dd>{money(view.invoice.refundedPaise)}</dd></div>{view.openRefundPaise > 0 && <div><dt>Refunds not finished</dt><dd>{money(view.openRefundPaise)}</dd></div>}</dl>
      <section className="payment-list" aria-label="Credit notes on this invoice"><h3 className="ab-panel-title">Credit notes</h3>{!view.credits.length && <p>No credit note issued.</p>}
        {view.credits.map(credit => <article className="payment-row" key={credit.id}>
          <div className="payment-row-main"><strong>{credit.number}</strong><strong className="ab-money">{money(credit.totalPaise)}</strong></div>
          <p>{credit.lines.map(line => line.quantity ? `${line.quantity} × ${line.name}` : `Price reduction on ${line.name}`).join('; ')}. {credit.next === 'release' ? 'Returned to the order.' : 'Not charged.'}</p>
          <p className="ab-muted">{credit.reason} · issued {paymentTime(credit.issuedAt)} by {credit.issuedBy} · approved by {credit.approvedBy} · counts on business day {credit.tradingDate}</p>
          <details><summary>Credit note {credit.number} as issued</summary><pre className="kitchen-output bill-output" aria-label={`Credit note ${credit.number} as issued`}>{credit.text}</pre></details>
        </article>)}
      </section>
      <section className="payment-list" aria-label="Refunds on this invoice"><h3 className="ab-panel-title">Refunds</h3>{!view.refunds.length && <p>No refund asked for.</p>}
        {view.refunds.map(refund => <article className="payment-row" key={refund.id} data-state={refund.state}>
          <div className="payment-row-main"><strong>{refundDestinations[refund.destination]}</strong><RefundBadge state={refund.state} /><strong className="ab-money">{money(refund.amountPaise)}</strong></div>
          <p className="ab-muted">{refund.reason} · from the {methodLabel[refund.paymentMethod].toLowerCase() === 'cash' ? 'cash' : 'UPI'} payment of {money(refund.paymentPaise)}{refund.reference ? ` · refund reference ${refund.reference}` : ''}</p>
          <ul className="bill-history">{refund.history.map(event => <li key={event.version}>{eventLabels[event.state]} · {event.by}, {paymentTime(event.at)}{event.approver ? ` · approved by ${event.approver}` : ''}{event.channel ? ` · seen in ${upiChannels[event.channel].toLowerCase()}` : ''}{event.note && event.version > 1 ? ` · ${event.note}` : ''}</li>)}</ul>
          {!['completed', 'withdrawn'].includes(refund.state) && <div className="form-actions">
            {refund.state === 'requested' && <button className="ab-btn" disabled={frozen || !view.dayOpen} onClick={() => open('approve', refund)}>Approve refund</button>}
            {['approved', 'failed'].includes(refund.state) && refund.method === 'upi' && <button className="ab-btn" disabled={frozen || !view.dayOpen} onClick={() => open('start', refund)}>{refund.state === 'failed' ? 'Try UPI refund again' : 'Send UPI refund'}</button>}
            {(refund.method === 'cash' ? ['approved', 'failed'] : ['executing']).includes(refund.state) && <><button className="ab-btn" disabled={frozen || !view.dayOpen || (refund.method === 'upi' && !view.canVerifyUpi)} onClick={() => open('complete', refund)}>{refund.method === 'cash' ? 'Cash handed over' : 'Confirm UPI refund'}</button><button className="ab-btn" disabled={frozen || !view.dayOpen} onClick={() => open('fail', refund)}>{refund.method === 'cash' ? 'Could not hand over' : 'Refund failed'}</button></>}
            {refund.state !== 'executing' && <button className="ab-btn" disabled={frozen || !view.dayOpen} onClick={() => open('withdraw', refund)}>Withdraw refund</button>}
          </div>}
          {refund.state === 'executing' && !view.canVerifyUpi && <p className="ab-muted">Only the owner can confirm UPI refunds under the current settings.</p>}
        </article>)}
      </section>
    </div><div className="bill-controls">
      {!view.dayOpen && <p className="ab-banner">The business day is not open. Open it before recording credits or refunds.</p>}
      {action ? <RefundActionForm key={action.refund.id + action.kind} action={action} request={request} connected={connected} drawer={view.drawer} onCancel={() => { request.clear(); setAction(null); }} /> : <>
        <div className="payment-methods" role="group" aria-label="Correction type">{(['credit', 'refund'] as const).map(value => <button key={value} type="button" className="ab-chip" aria-pressed={section === value} disabled={busy} onClick={() => switchTo(value)}>{value === 'credit' ? 'Credit note' : 'Refund'}</button>)}</div>
        {section === 'credit' ? <CreditForm key={`credit-${form}`} view={view} request={request} session={session} frozen={frozen} onTyped={setTyped} /> : <RefundForm key={`refund-${form}`} view={view} request={request} frozen={frozen} onTyped={setTyped} />}
      </>}
      <section className="payment-list" aria-label="Order completion"><h3 className="ab-panel-title">Before this order can be completed</h3>{view.completion.ready ? <p>Billing, payments, refunds and kitchen work are all finished.</p> : <ul className="bill-history">{view.completion.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul>}</section>
      <button className="ab-btn" disabled={busy} onClick={close}>{attempt ? 'Close and keep request held' : 'Close credits and refunds'}</button>
    </div></div>}
    {!view && <button className="ab-btn" disabled={busy} onClick={close}>Close credits and refunds</button>}
  </>}</Modal>;
}

type Request = ReturnType<typeof usePaymentRequest>;
function CreditForm({ view, request, session, frozen, onTyped }: { view: InvoiceCorrections; request: Request; session: SessionView; frozen: boolean; onTyped: (typed: boolean) => void }) {
  const [kind, setKind] = useState<'items' | 'amount'>('items'), [quantities, setQuantities] = useState<Record<string, string>>({}), [lineId, setLineId] = useState(''), [reduction, setReduction] = useState(''), [next, setNext] = useState<CreditNext | ''>(''), [reason, setReason] = useState('');
  const [preview, setPreview] = useState<{ request: CreditRequest; result: CreditPreview } | null>(null), [reviewing, setReviewing] = useState(false), [print, setPrint] = useState(true), [checked, setChecked] = useState(false), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  const { fields } = request, ticket = useRef(0), heading = useRef<HTMLHeadingElement>(null);
  const change = () => { ticket.current++; setPreview(null); setChecked(false); setReviewing(false); onTyped(true); };
  useEffect(() => { if (preview) heading.current?.focus(); }, [preview]);
  if (!view.credit.available) return <p className={view.netInvoicePaise ? 'ab-banner' : ''}>{view.credit.reason}</p>;
  const creditable = view.lines.filter(line => line.remainingQuantity > 0), chosen = creditable.map(line => ({ line, quantity: Number(quantities[line.lineId] || 0) })).filter(({ quantity }) => quantity !== 0), reductionPaise = amount(reduction);
  const itemsReady = chosen.length > 0 && chosen.every(({ line, quantity }) => Number.isInteger(quantity) && quantity > 0 && quantity <= line.remainingQuantity), ready = !frozen && reason.trim().length >= 3 && (kind === 'items' ? itemsReady && !!next : !!lineId && !!reductionPaise);
  async function review() {
    if (!ready) return; const body: CreditRequest = { invoiceId: view.invoice.id, expectedLedgerVersion: view.ledgerVersion, selection: kind === 'items' ? { kind, lines: chosen.map(({ line, quantity }) => ({ lineId: line.lineId, quantity })) } : { kind, lines: [{ lineId, amountPaise: reductionPaise! }] }, next: kind === 'items' ? next as CreditNext : 'final', reason: reason.trim() };
    const mine = ++ticket.current; request.clear(); setReviewing(true);
    try { const result = await api.creditPreview(body, session.csrfToken); if (mine === ticket.current) { setPreview({ request: body, result }); setChecked(false); } } catch (caught) { if (mine === ticket.current) request.report(caught); } finally { if (mine === ticket.current) setReviewing(false); }
  }
  function issue() { if (!preview || !checked || !approver.trim() || !password) return; const credential = password; setPassword(''); void request.submit('credit', { ...preview.request, previewToken: preview.result.token, print, confirmed: true }, `credit note of ${money(preview.result.totals.totalPaise)} on ${view.invoice.number}`, { approver, password: credential, binding: preview.result.binding }); }
  const totals = preview?.result.totals, after = preview?.result.after;
  return <fieldset disabled={frozen}><legend>Issue a credit note</legend>
    <p>Use this when the issued invoice charges too much or for the wrong items. It does not return money by itself.</p>
    <Field id="credit-kind" label="What is being corrected?" hint="Tax is worked out from the issued invoice.">{props => <select {...props} value={kind} onChange={event => { setKind(event.target.value as typeof kind); change(); }}><option value="items">Whole items or charges</option><option value="amount">Price of one line</option></select>}</Field>
    {kind === 'items' ? <>
      <div className="form-grid">{creditable.map(line => { const typed = Number(quantities[line.lineId] || 0); return <Field key={line.lineId} id={`credit-${line.lineId}`} label={`Quantity of ${line.name}`} error={typed > line.remainingQuantity || typed < 0 || !Number.isInteger(typed) ? `Enter a whole number from 0 to ${line.remainingQuantity}.` : undefined} hint={`Up to ${line.remainingQuantity} left, worth ${money(line.remainingPaise)} with tax.`}>{props => <input {...props} type="number" min="0" max={line.remainingQuantity} step="1" value={quantities[line.lineId] ?? ''} placeholder="0" onChange={event => { setQuantities({ ...quantities, [line.lineId]: event.target.value }); change(); }} />}</Field>; })}</div>
      <button type="button" className="ab-btn" onClick={() => { setQuantities(Object.fromEntries(creditable.map(line => [line.lineId, String(line.remainingQuantity)]))); change(); }}>Everything left on this invoice</button>
      <Field id="credit-next" label="What happens to these items?" error={fields.next} hint={next === 'release' ? 'Bill them again from the order, or cancel them there. Sent items also need a kitchen amendment.' : next === 'final' ? 'They stay on the order as served and are not billed again.' : 'Choose one.'}>{props => <select {...props} value={next} onChange={event => { setNext(event.target.value as CreditNext | ''); change(); }}><option value="">Choose</option><option value="release">Return them to the order</option><option value="final">Do not charge for them</option></select>}</Field>
    </> : <div className="form-grid">
      <Field id="credit-line" label="Line" hint="One line at a time.">{props => <select {...props} value={lineId} onChange={event => { setLineId(event.target.value); change(); }}><option value="">Choose a line</option>{creditable.filter(line => line.remainingPaise).map(line => <option key={line.lineId} value={line.lineId}>{line.name} · {money(line.remainingPaise)} left</option>)}</select>}</Field>
      <Field id="credit-amount" label="Reduce by, including tax (INR)" error={fields['selection.lines.0.amountPaise'] ?? (reduction && !reductionPaise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint="No more than what is left on the line.">{props => <input {...props} inputMode="decimal" autoComplete="off" value={reduction} onChange={event => { setReduction(event.target.value); change(); }} />}</Field>
    </div>}
    <Field id="credit-reason" label="Reason for the credit note" error={fields.reason} hint="Required. Printed on the credit note.">{props => <input {...props} maxLength={300} value={reason} onChange={event => { setReason(event.target.value); change(); }} />}</Field>
    <button type="button" className="ab-btn" disabled={!ready || reviewing} onClick={() => { void review(); }}>{reviewing ? 'Working it out…' : 'Review credit note'}</button>
    {preview && totals && after && <section className="bill-preview" aria-label="Credit note preview"><h3 className="ab-panel-title" ref={heading} tabIndex={-1}>Review before issuing</h3>
      <ul className="bill-history">{preview.result.lines.map(line => <li key={line.lineId}>{line.quantity ? `${line.quantity} × ${line.name}` : `Price reduction on ${line.name}`} · {money(line.totalPaise)}</li>)}</ul>
      <dl className="bill-totals"><div><dt>Taxable value</dt><dd>{money(totals.taxablePaise)}</dd></div>{preview.result.taxSummary.filter(row => row.rateBps).map(row => <div key={row.profileId + row.componentLabel}><dt>{row.componentLabel} {(row.rateBps / 100).toFixed(2)}%</dt><dd>{money(row.taxPaise)}</dd></div>)}{totals.roundingPaise !== 0 && <div><dt>Rounding</dt><dd>{money(totals.roundingPaise)}</dd></div>}<div className="bill-total"><dt>Credit note total</dt><dd>{money(totals.totalPaise)}</dd></div><div><dt>Invoice after this credit</dt><dd>{money(after.netInvoicePaise)}</dd></div><div><dt>{after.refundDuePaise ? 'Then owed back to the customer' : 'Then due from the customer'}</dt><dd>{money(after.refundDuePaise || after.balancePaise)}</dd></div></dl>
      {after.refundDuePaise > 0 && <p className="ab-banner">This does not return any money. Ask for a refund afterwards to give back {money(after.refundDuePaise)}.</p>}
      <OwnerApproval id="credit" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />
      <label className="catalogue-check"><input type="checkbox" checked={print} onChange={event => setPrint(event.target.checked)} />Print the credit note on the counter printer.</label>
      <label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />I checked the items and the total. A credit note cannot be edited or undone.</label>
      <button type="button" className="ab-btn ab-btn--primary" disabled={!checked || !approver.trim() || !password} onClick={issue}>Issue credit note for {money(totals.totalPaise)}</button>
    </section>}
  </fieldset>;
}

function RefundForm({ view, request, frozen, onTyped }: { view: InvoiceCorrections; request: Request; frozen: boolean; onTyped: (typed: boolean) => void }) {
  const open = view.payments.filter(payment => payment.refundablePaise > 0), owed = Math.max(0, view.refundDuePaise - view.openRefundPaise), suggest = (id: string) => { const payment = open.find(item => item.id === id); return payment && owed ? formatPaise(Math.min(owed, payment.refundablePaise)) : ''; };
  const [paymentId, setPaymentId] = useState(open.length === 1 ? open[0].id : ''), [value, setValue] = useState(suggest(open.length === 1 ? open[0].id : '')), [destination, setDestination] = useState<RefundDestination | ''>(''), [reason, setReason] = useState(''), [reopens, setReopens] = useState(false), [checked, setChecked] = useState(false);
  const { fields } = request, payment = open.find(item => item.id === paymentId), paise = amount(value), tooMuch = !!payment && !!paise && paise > payment.refundablePaise, extra = paise ? Math.max(0, paise - owed) : 0;
  if (!open.length) return <p>{view.payments.length ? 'Every confirmed payment on this invoice is already refunded or being refunded.' : 'No money was received on this invoice, so there is nothing to refund.'}</p>;
  const ready = !frozen && view.dayOpen && !!payment && !!paise && !tooMuch && !!destination && reason.trim().length >= 3 && checked && (!extra || reopens), change = () => { setChecked(false); setReopens(false); onTyped(true); };
  return <fieldset disabled={frozen || !view.dayOpen}><legend>Ask for a refund</legend>
    <p>{owed ? `${money(owed)} is owed back and not asked for yet.` : view.openRefundPaise ? 'A refund is already in progress. Finish it in the list, or ask for another one here.' : 'The invoice still charges everything that was paid. If it charged too much, issue a credit note first.'}</p>
    <Field id="refund-payment" label="Original payment" hint={payment ? `${money(payment.refundablePaise)} of it can still be refunded.` : 'Every refund is linked to the payment it returns.'}>{props => <select {...props} value={paymentId} onChange={event => { setPaymentId(event.target.value); setValue(suggest(event.target.value)); setDestination(''); change(); }}><option value="">Choose a payment</option>{open.map(item => <option key={item.id} value={item.id}>{methodLabel[item.method]} {money(item.amountPaise)} · {paymentTime(item.confirmedAt)}{item.reference ? ` · ${item.reference}` : ''}</option>)}</select>}</Field>
    <div className="form-grid">
      <Field id="refund-amount" label="Amount to return (INR)" error={fields.amountPaise ?? (tooMuch ? `At most ${money(payment!.refundablePaise)} can still be refunded.` : value && !paise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint="At most two decimal places.">{props => <input {...props} inputMode="decimal" autoComplete="off" value={value} onChange={event => { setValue(event.target.value); change(); }} />}</Field>
      <Field id="refund-destination" label="How is it returned?" error={fields.destination} hint="Do not enter account numbers or UPI IDs here.">{props => <select {...props} value={destination} disabled={!payment} onChange={event => { setDestination(event.target.value as RefundDestination | ''); change(); }}><option value="">Choose</option>{(Object.keys(refundDestinations) as RefundDestination[]).filter(key => key !== 'original-upi' || payment?.method === 'upi').map(key => <option key={key} value={key}>{refundDestinations[key]}</option>)}</select>}</Field>
    </div>
    <Field id="refund-reason" label="Reason for the refund" error={fields.reason} hint="Required. The owner sees this before approving.">{props => <input {...props} maxLength={500} value={reason} onChange={event => { setReason(event.target.value); change(); }} />}</Field>
    {extra > 0 && !tooMuch && <><p className="ab-banner">The invoice still charges {money(extra)} of this. After the refund that amount is due again, and the order cannot be completed until it is paid or credited.</p><label className="catalogue-check"><input type="checkbox" checked={reopens} onChange={event => { setReopens(event.target.checked); onTyped(true); }} />I understand that {money(extra)} will be due again.</label></>}
    <label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => { setChecked(event.target.checked); onTyped(true); }} />I checked the payment and the amount.</label>
    <button type="button" className="ab-btn ab-btn--primary" disabled={!ready} onClick={() => { void request.submit('request-refund', { paymentId, expectedLedgerVersion: view.ledgerVersion, amountPaise: paise, destination, reason: reason.trim(), reopensBalance: reopens, confirmed: true }, `refund of ${money(paise!)} on ${view.invoice.number}`); }}>{paise ? `Ask for refund of ${money(paise)}` : 'Ask for refund'}</button>
    <p className="ab-muted">Nothing is returned yet. The owner approves the request first.</p>
  </fieldset>;
}

function RefundActionForm({ action, request, connected, drawer, onCancel }: { action: Action; request: Request; connected: boolean; drawer: 'none' | 'simulated'; onCancel: () => void }) {
  const { refund, kind } = action, { fields } = request, cash = refund.method === 'cash', heading = useRef<HTMLLegendElement>(null);
  const [text, setText] = useState(''), [channel, setChannel] = useState<UpiChannel | ''>(''), [reference, setReference] = useState(''), [checked, setChecked] = useState(false), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  useEffect(() => { heading.current?.focus(); }, []);
  const reason = text.trim(), needsApproval = kind === 'approve' || (kind === 'withdraw' && refund.state !== 'requested'), needsReason = ['fail', 'withdraw'].includes(kind);
  const ready = connected && !request.attempt && checked && (!needsReason || reason.length >= 3) && (!needsApproval || (!!approver.trim() && !!password)) && (kind !== 'complete' || cash || (!!channel && reference.trim().length >= 4));
  const label = `${money(refund.amountPaise)} on ${refund.invoiceNumber}`;
  function submit() {
    if (!ready) return; const base = { refundId: refund.id, expectedVersion: refund.version, confirmed: true }, credential = password; setPassword('');
    if (kind === 'approve') void request.submit('approve-refund', base, `approve refund of ${label}`, { approver, password: credential, binding: refundBinding(refund) });
    else if (kind === 'start') void request.submit('start-refund', base, `UPI refund of ${label}`);
    else if (kind === 'complete') void request.submit('complete-refund', { ...base, channel: cash ? null : channel, reference: cash ? null : reference.trim(), note: reason || null }, `complete refund of ${label}`);
    else if (kind === 'fail') void request.submit('fail-refund', { ...base, reason }, `failed refund of ${label}`);
    else void request.submit('withdraw-refund', { ...base, reason }, `withdraw refund of ${label}`, needsApproval ? { approver, password: credential, binding: withdrawBinding(refund, reason) } : null);
  }
  const titles: Record<Kind, string> = { approve: 'Approve this refund', start: 'Send this UPI refund', complete: cash ? 'Record cash handed over' : 'Confirm the UPI refund', fail: cash ? 'Cash could not be handed over' : 'The UPI refund failed', withdraw: 'Withdraw this refund' };
  const checks: Record<Kind, string> = { approve: `Return ${money(refund.amountPaise)}: ${refundDestinations[refund.destination]}.`, start: `I sent ${money(refund.amountPaise)} in the restaurant’s own app.`, complete: cash ? `I gave the customer ${money(refund.amountPaise)} in cash.` : `I saw this refund of ${money(refund.amountPaise)} as successful in the restaurant’s account.`, fail: cash ? 'The customer did not receive this cash.' : 'I checked the restaurant’s account and this refund did not go through.', withdraw: 'No money was returned for this request.' };
  const buttons: Record<Kind, string> = { approve: 'Approve refund', start: 'Mark as sent', complete: cash ? `Confirm ${money(refund.amountPaise)} cash returned` : 'Confirm refund returned', fail: 'Record failure', withdraw: 'Withdraw refund' };
  return <fieldset disabled={request.busy || !!request.attempt} className="payment-action"><legend ref={heading} tabIndex={-1}>{titles[kind]}</legend>
    <p>{refundDestinations[refund.destination]} · {label} · asked for by {refund.requestedBy}. Reason: {refund.reason}</p>
    {kind === 'approve' && <p>This allows the refund. It does not return the money.</p>}
    {kind === 'start' && <p>Send the money yourself in the restaurant’s merchant or bank app. The RMS does not move money. It counts as returned only after you confirm it here.</p>}
    {kind === 'complete' && !cash && <>
      <Field id="refund-channel" label="Where did you see the refund?" error={fields.channel} hint="Use the restaurant’s own account.">{props => <select {...props} value={channel} onChange={event => setChannel(event.target.value as UpiChannel | '')}><option value="">Choose where you checked</option>{Object.entries(upiChannels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>}</Field>
      <Field id="refund-reference" label="Refund reference" error={fields.reference} hint="Required. The reference of the refund, not of the original payment.">{props => <input {...props} autoComplete="off" maxLength={60} value={reference} onChange={event => setReference(event.target.value)} />}</Field>
    </>}
    {(needsReason || kind === 'complete') && <Field id="refund-note" label={kind === 'fail' ? 'What happened?' : kind === 'withdraw' ? 'Why is it withdrawn?' : 'Note (optional)'} error={fields.reason ?? fields.note} hint={needsReason ? kind === 'fail' ? 'Required. The refund stays owed and can be tried again.' : 'Required. The request stays on record.' : 'Anything useful for later checks. No account details.'}>{props => <input {...props} maxLength={300} value={text} onChange={event => setText(event.target.value)} />}</Field>}
    {needsApproval && <OwnerApproval id="refund" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />}
    <label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />{checks[kind]}</label>
    {kind === 'complete' && cash && <p className="ab-muted">{drawer === 'none' ? 'No cash drawer is set up; open the till by hand.' : 'TEST drawer simulation: confirming records one drawer opening.'}</p>}
    <div className="form-actions"><button type="button" className="ab-btn ab-btn--primary" disabled={!ready} onClick={submit}>{buttons[kind]}</button><button type="button" className="ab-btn" onClick={onCancel}>Back</button></div>
  </fieldset>;
}
