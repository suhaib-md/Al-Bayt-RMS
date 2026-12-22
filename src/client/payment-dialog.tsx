import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import type { Settlement } from '../shared/billing-contracts';
import { differenceKinds, reuseBinding, reversalBinding, upiChannels, type InvoicePayments, type PaymentRecord, type PaymentState, type Replacement, type UpiChannel } from '../shared/payment-contracts';
import { equalShares, formatPaise, parsePaise } from '../shared/money';
import { api } from './api';
import { Modal } from './modal';
import { usePaymentRequest, type LedgerResult, type PaymentIntent } from './payment-request';

const money = (paise: number) => `INR ${formatPaise(paise)}`;
export const paymentTime = (at: string) => new Date(at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
const stateLabels: Record<PaymentState, [string, string | undefined]> = { pending: ['Awaiting verification', 'warning'], confirmed: ['Confirmed', 'success'], rejected: ['Not received', undefined], reversed: ['Reversed', undefined] };
const settlementLabels: Record<Settlement, [string, string | undefined]> = { unpaid: ['Unpaid', 'warning'], 'part-paid': ['Part paid', 'warning'], paid: ['Paid', 'success'], credited: ['Credited', undefined] };
export const PaymentStateBadge = ({ state }: { state: PaymentState }) => <span className="ab-badge" data-tone={stateLabels[state][1]}>{stateLabels[state][0]}</span>;
export const SettlementBadge = ({ settlement }: { settlement: Settlement }) => <span className="ab-badge" data-tone={settlementLabels[settlement][1]}>{settlementLabels[settlement][0]}</span>;
export const methodLabel = { cash: 'Cash', upi: 'UPI' } as const;
const amount = (text: string) => { try { return parsePaise(text); } catch { return null; } };
type Action = { kind: 'verify' | 'reject' | 'reverse' | 'difference'; payment: PaymentRecord };

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint: string; children: (props: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode }) {
  return <div className="ab-field"><label htmlFor={id}>{label}</label>{children({ id, className: 'ab-input', 'aria-invalid': !!error, 'aria-describedby': `${id}-hint` })}<p id={`${id}-hint`} className={error ? 'ab-error' : 'ab-muted'}>{error ?? hint}</p></div>;
}
export function OwnerApproval({ id, approver, password, onApprover, onPassword }: { id: string; approver: string; password: string; onApprover: (value: string) => void; onPassword: (value: string) => void }) {
  return <fieldset><legend>Fresh owner approval</legend><div className="form-grid"><div className="ab-field"><label htmlFor={`${id}-approver`}>Approving owner staff ID</label><input id={`${id}-approver`} className="ab-input" autoComplete="off" value={approver} onChange={event => onApprover(event.target.value)} /></div><div className="ab-field"><label htmlFor={`${id}-password`}>Approving owner password</label><input id={`${id}-password`} className="ab-input" type="password" autoComplete="off" value={password} onChange={event => onPassword(event.target.value)} /></div></div></fieldset>;
}
export function HeldRequest({ request, connected }: { request: ReturnType<typeof usePaymentRequest>; connected: boolean }) {
  if (!request.attempt || request.busy) return null;
  return <div className="ab-banner"><strong>Unconfirmed request held · {request.attempt.label}</strong><div className="form-actions"><button className="ab-btn ab-btn--primary" disabled={!connected} onClick={() => { void request.retry(); }}>Retry same request</button><button className="ab-btn" disabled={!connected} onClick={() => { void request.check(); }}>Check outcome</button></div></div>;
}

/** Records and reviews payments on one issued invoice. Amounts always come back from the local service. */
export function PaymentDialog({ invoiceId, session, connected, onClose, onChanged, onSessionChanged, onCorrections }: { invoiceId: string | null; session: SessionView; connected: boolean; onClose: () => void; onCorrections: (invoiceId: string) => void; onChanged: () => void; onSessionChanged: () => void }) {
  const [current, setCurrent] = useState<string | null>(null), [view, setView] = useState<InvoicePayments | null>(null), [loading, setLoading] = useState(false), [loadError, setLoadError] = useState(''), [notice, setNotice] = useState(''), [change, setChange] = useState<number | null>(null), [settled, setSettled] = useState(true);
  const [method, setMethod] = useState<'cash' | 'upi'>('cash'), [people, setPeople] = useState(1), [paying, setPaying] = useState(''), [tendered, setTendered] = useState(''), [reference, setReference] = useState(''), [received, setReceived] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const latest = useRef(0), seen = useRef<InvoicePayments | null>(null);
  const request = usePaymentRequest(session, connected, onSessionChanged, done);
  const { busy, attempt, fields } = request;

  function reset(next: InvoicePayments, sharing: number) { const left = Math.min(Math.max(1, sharing), 100); setPeople(left); setPaying(next.availablePaise ? formatPaise(equalShares(next.availablePaise, left)[0]) : ''); setTendered(''); setReference(''); setReceived(false); }
  async function load(id: string, sharing: number | null) {
    const ticket = ++latest.current; setLoading(true); setLoadError('');
    try {
      const next = await api.invoicePayments(id); if (ticket !== latest.current) return;
      const before = seen.current; seen.current = next; setView(next);
      if (sharing !== null) reset(next, sharing);
      else if (before && before.invoice.id === id && before.paymentVersion !== next.paymentVersion) { reset(next, people); setAction(null); setChange(null); setSettled(false); setNotice('Payments on this invoice changed on another device. Check the balance before continuing.'); }
    } catch (caught) { if (ticket === latest.current) { setLoadError('The payments could not be loaded. Nothing was changed.'); request.report(caught); } } finally { if (ticket === latest.current) setLoading(false); }
  }
  async function done(result: LedgerResult, intent: PaymentIntent) {
    setAction(null); onChanged();
    if (result.kind === 'payment') {
      const text: Record<string, string> = { cash: `Cash received: ${money(result.amountPaise)}.`, upi: `UPI ${money(result.amountPaise)} recorded and awaiting verification. It is not counted as paid yet.`, confirm: `UPI ${money(result.amountPaise)} verified.`, reject: `UPI ${money(result.amountPaise)} marked not received. The entry is kept.`, reverse: `Payment of ${money(result.amountPaise)} reversed${result.replacementId ? ' and replaced' : ''}. The original entry is kept.` };
      setNotice(`${text[intent.operation]}${result.drawer === 'simulated' ? ' TEST drawer opening recorded.' : ''} Balance ${money(result.balancePaise)}.`); setChange(intent.operation === 'cash' ? result.changePaise : null); setSettled(['cash', 'confirm'].includes(intent.operation));
      setCurrent(result.invoiceId); await load(result.invoiceId, ['cash', 'upi'].includes(intent.operation) ? people - 1 : people);
    } else { setSettled(false); setNotice(result.kind === 'exception' ? 'Statement difference recorded. Follow it up in Bills › Payments to check.' : 'The held request was recorded.'); if (current) await load(current, people); }
  }
  useEffect(() => { seen.current = null; setView(null); setNotice(''); setChange(null); setAction(null); setMethod('cash'); request.clear(); setCurrent(invoiceId); if (invoiceId) void load(invoiceId, 1); else latest.current++; }, [invoiceId]);
  useEffect(() => { if (request.error) document.querySelector<HTMLElement>('#payment-dialog [role=alert]')?.focus(); }, [request.error]);
  useEffect(() => {
    if (!current) return; const update = () => { if (!busy && connected) void load(current, null); };
    window.addEventListener('rms:orders-changed', update); return () => window.removeEventListener('rms:orders-changed', update);
  }, [current, busy, connected, people]);

  function close() { if (busy) return; const typed = !!tendered || !!reference || received || !!action; if (!attempt && typed && !window.confirm('Close without recording what you entered?')) return; onClose(); }
  const frozen = busy || !!attempt || loading || !view, amountPaise = amount(paying), tenderedPaise = amount(tendered), available = view?.availablePaise ?? 0;
  const tooMuch = amountPaise !== null && amountPaise > available, valid = !!amountPaise && !tooMuch, short = valid && tenderedPaise !== null && tenderedPaise < amountPaise, due = valid && tenderedPaise !== null && !short ? tenderedPaise - amountPaise : null;
  const shares = available ? equalShares(available, people) : [], larger = shares.filter(share => share === shares[0]).length;
  function record() {
    if (!view || !valid) return; const base = { invoiceId: view.invoice.id, expectedPaymentVersion: view.paymentVersion, amountPaise }; setNotice(''); setChange(null);
    if (method === 'cash') void request.submit('cash', { ...base, tenderedPaise, received: true }, `cash ${money(amountPaise)} on ${view.invoice.number}`);
    else void request.submit('upi', { ...base, reference: reference.trim() || null }, `UPI ${money(amountPaise)} on ${view.invoice.number}`);
  }

  return <Modal open={!!invoiceId} title={view ? `Payment for ${view.invoice.number}` : 'Payment'} id="payment-dialog" busy={busy} wide focusDialog onClose={close}>{invoiceId && <>
    <p id="payment-dialog-description">{view ? `${view.invoice.destination} · order ${view.invoice.orderReference} · issued ${paymentTime(view.invoice.issuedAt)}.` : 'Loading the saved invoice…'} Taking payment does not change kitchen work or free a table.</p>
    {(request.error || loadError) && <div className="ab-banner staff-error" role="alert" tabIndex={-1}>{request.error || loadError}{loadError && current && <div className="form-actions"><button className="ab-btn" disabled={loading || !connected} onClick={() => { request.clear(); void load(current, 1); }}>Load payments again</button></div>}</div>}
    {notice && <div className={settled ? 'result-banner' : 'ab-banner'} role="status">{notice}{change !== null && <p className="payment-change">Give change <strong className="ab-money">{money(change)}</strong></p>}</div>}
    {busy && <p role="status">Waiting for the local service…</p>}
    {!connected && <p className="ab-banner">Disconnected. Nothing can be recorded until the local service reconnects.</p>}
    <HeldRequest request={request} connected={connected} />
    {view && <div className="bill-layout"><div className="bill-document">
      {view.siblings.length > 1 && <div className="ab-field"><label htmlFor="payment-invoice">Invoice on this order</label><select id="payment-invoice" className="ab-input" value={view.invoice.id} disabled={frozen} onChange={event => { setCurrent(event.target.value); setNotice(''); setChange(null); setAction(null); void load(event.target.value, 1); }}>{view.siblings.map(item => <option key={item.id} value={item.id}>{item.number} · {item.balancePaise ? `${money(item.balancePaise)} due` : 'nothing due'}{item.pendingPaise ? ' · UPI awaiting verification' : ''}</option>)}</select></div>}
      <div className="bill-due"><span>Amount due</span><strong className="ab-money">{money(view.balancePaise)}</strong><SettlementBadge settlement={view.invoice.settlement} />{view.invoice.origin === 'test' && <span className="ab-badge">TEST · not for trading</span>}</div>
      <dl className="bill-totals"><div><dt>Invoice total</dt><dd>{money(view.invoice.payablePaise)}</dd></div>{view.creditedPaise > 0 && <div><dt>Credited</dt><dd>{money(view.creditedPaise)}</dd></div>}<div><dt>Confirmed payments</dt><dd>{money(view.confirmedPaise)}</dd></div>{view.refundedPaise > 0 && <div><dt>Returned to the customer</dt><dd>{money(view.refundedPaise)}</dd></div>}{view.pendingPaise > 0 && <div><dt>UPI awaiting verification</dt><dd>{money(view.pendingPaise)}</dd></div>}<div><dt>Left to record</dt><dd>{money(view.availablePaise)}</dd></div></dl>
      {(view.refundDuePaise > 0 || view.openRefundPaise > 0) && <p className="ab-banner">{view.refundDuePaise ? `${money(view.refundDuePaise)} is owed back to the customer.` : `A refund of ${money(view.openRefundPaise)} is not finished.`} It is not returned until the refund is completed.</p>}
      <section className="payment-list" aria-label="Payments on this invoice"><h3 className="ab-panel-title">Payments</h3>{!view.payments.length && <p>No payment recorded yet.</p>}
        {view.payments.map(item => <article className="payment-row" key={item.id} data-state={item.state}>
          <div className="payment-row-main"><strong>{methodLabel[item.method]}</strong><PaymentStateBadge state={item.state} /><strong className="ab-money">{money(item.amountPaise)}</strong></div>
          <p className="ab-muted">{item.tenderedPaise !== null ? `Given ${money(item.tenderedPaise)}, change ${money(item.changePaise!)} · ` : item.reference ? `Reference ${item.reference} · ` : 'No reference · '}recorded {paymentTime(item.recordedAt)} by {item.recordedBy}{item.replacesId ? ' · replaces a mistaken entry' : ''}{item.replacedById ? ' · replaced' : ''}</p>
          {item.method === 'upi' && item.confirmedAt && <p className="ab-muted">Verified {paymentTime(item.confirmedAt)} by {item.confirmedBy} through {upiChannels[item.channel!].toLowerCase()}.</p>}
          {item.history.filter(event => event.note && event.version > 1).map(event => <p className="ab-muted" key={event.version}>{stateLabels[event.state][0]}: {event.note}{event.approver ? ` · approved by ${event.approver}` : ''}</p>)}
          {!!item.referenceUses.length && <p className="ab-banner">Same reference as {item.referenceUses.map(use => `${use.invoiceNumber} (${money(use.amountPaise)}, ${stateLabels[use.state][0].toLowerCase()})`).join('; ')}.</p>}
          {['pending', 'confirmed'].includes(item.state) && <div className="form-actions">
            {item.state === 'pending' && <><button className="ab-btn" disabled={frozen || !connected || !view.canVerifyUpi || !view.dayOpen} onClick={() => { request.clear(); setAction({ kind: 'verify', payment: item }); }}>Verify receipt</button><button className="ab-btn" disabled={frozen || !connected || !view.dayOpen} onClick={() => { request.clear(); setAction({ kind: 'reject', payment: item }); }}>Not received</button></>}
            {item.state === 'confirmed' && !item.refundPaise && <button className="ab-btn" disabled={frozen || !connected || !view.dayOpen} onClick={() => { request.clear(); setAction({ kind: 'reverse', payment: item }); }}>Correct a mistake</button>}
            {item.state === 'confirmed' && item.method === 'upi' && <button className="ab-btn" disabled={frozen || !connected} onClick={() => { request.clear(); setAction({ kind: 'difference', payment: item }); }}>Statement differs</button>}
          </div>}
          {item.refundPaise > 0 && <p className="ab-muted">{money(item.refundPaise)} of this payment is refunded or being refunded.</p>}
          {item.state === 'pending' && !view.canVerifyUpi && <p className="ab-muted">Only the owner can verify UPI payments under the current settings.</p>}
        </article>)}
      </section>
    </div><div className="bill-controls">
      {!view.dayOpen && <p className="ab-banner">The business day is not open. Open it before recording payments.</p>}
      {action ? <ActionForm key={action.payment.id + action.kind} action={action} request={request} connected={connected} onCancel={() => { request.clear(); setAction(null); }} />
        : view.availablePaise > 0 ? <fieldset disabled={frozen || !view.dayOpen}><legend>Record a payment</legend>
          <div className="payment-methods" role="group" aria-label="Payment method">{(['cash', 'upi'] as const).map(value => <button key={value} type="button" className="ab-chip" aria-pressed={method === value} onClick={() => { setMethod(value); setReceived(false); request.clear(); }}>{methodLabel[value]}</button>)}</div>
          <Field id="payment-people" label="People still paying equal shares" hint={people > 1 ? `Shares: ${larger < people ? `${larger} × ${money(shares[0])}, then ${people - larger} × ${money(shares.at(-1)!)}` : `${people} × ${money(shares[0])}`}.` : 'Leave at 1 to pay the whole amount.'}>{props => <input {...props} type="number" min="1" max="100" step="1" value={people} onChange={event => { const next = Math.trunc(Number(event.target.value)); if (next >= 1 && next <= 100) { setPeople(next); setPaying(formatPaise(equalShares(available, next)[0])); setReceived(false); } }} />}</Field>
          <div className="form-grid">
            <Field id="payment-amount" label="Amount to pay now (INR)" error={fields.amountPaise ?? (tooMuch ? `At most ${money(available)} is left to record.` : paying && !amountPaise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint={`${money(available)} is left to record.`}>{props => <input {...props} inputMode="decimal" autoComplete="off" value={paying} onChange={event => { setPaying(event.target.value); setReceived(false); }} />}</Field>
            {method === 'cash' && <Field id="payment-tendered" label="Cash given by the customer (INR)" error={fields.tenderedPaise ?? (short ? `${money(amountPaise - tenderedPaise)} short. Collect the rest or lower the amount.` : undefined)} hint="Change is worked out for you and is not counted as takings.">{props => <input {...props} inputMode="decimal" autoComplete="off" value={tendered} onChange={event => { setTendered(event.target.value); setReceived(false); }} />}</Field>}
          </div>
          {method === 'cash' ? <>
            <button type="button" className="ab-btn" disabled={!valid} onClick={() => { setTendered(paying); setReceived(false); }}>Exact amount given</button>
            <div className="payment-due" role="status"><span>Change to give</span><strong className="ab-money">{due === null ? '—' : money(due)}</strong></div>
            <label className="catalogue-check"><input type="checkbox" checked={received} disabled={due === null} onChange={event => setReceived(event.target.checked)} />I have the cash in hand.</label>
            <button className="ab-btn ab-btn--primary" disabled={!valid || due === null || !received || !connected} onClick={record}>{valid ? `Confirm ${money(amountPaise)} cash` : 'Confirm cash'}</button>
            {view.drawer === 'none' ? <p className="ab-muted">No cash drawer is set up; open the till by hand.</p> : <p className="ab-muted">TEST drawer simulation: confirming records one drawer opening.</p>}
          </> : <>
            <Field id="payment-reference" label="UPI reference (optional now)" error={fields.reference} hint="The transaction reference from the merchant or bank app, if you have it.">{props => <input {...props} autoComplete="off" maxLength={60} value={reference} onChange={event => setReference(event.target.value)} />}</Field>
            <p>This records the payment as awaiting verification. The balance stays due until someone sees the money in the restaurant’s own merchant or bank app. A customer’s screenshot is not enough. The RMS does not move money or check the bank.</p>
            <button className="ab-btn ab-btn--primary" disabled={!valid || !connected} onClick={record}>{valid ? `Record ${money(amountPaise)} UPI as awaiting verification` : 'Record UPI'}</button>
          </>}
        </fieldset> : <p>{view.balancePaise ? 'The rest of this invoice is awaiting UPI verification. Verify it, or mark it not received to take another payment.' : view.invoice.settlement === 'credited' ? 'This invoice is fully credited, so nothing is left to pay.' : 'This invoice is fully paid. Items added later go on a new bill.'}</p>}
      <section className="payment-list" aria-label="Order completion"><h3 className="ab-panel-title">Before this order can be completed</h3>{view.completion.ready ? <p>Billing, payments and kitchen work are all finished.</p> : <ul className="bill-history">{view.completion.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul>}</section>
      <button className="ab-btn" disabled={busy || !!attempt || !!action} onClick={() => onCorrections(view.invoice.id)}>Credits and refunds</button>
      <button className="ab-btn" disabled={busy} onClick={close}>{attempt ? 'Close and keep request held' : 'Close payment'}</button>
    </div></div>}
    {!view && <button className="ab-btn" disabled={busy} onClick={close}>Close payment</button>}
  </>}</Modal>;
}

function ActionForm({ action, request, connected, onCancel }: { action: Action; request: ReturnType<typeof usePaymentRequest>; connected: boolean; onCancel: () => void }) {
  const { payment, kind } = action, { fields } = request, heading = useRef<HTMLLegendElement>(null);
  const [text, setText] = useState(''), [channel, setChannel] = useState<UpiChannel | ''>(''), [reference, setReference] = useState(''), [checked, setChecked] = useState(false), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  const [replace, setReplace] = useState<'none' | 'cash' | 'upi'>('none'), [paying, setPaying] = useState(formatPaise(payment.amountPaise)), [tendered, setTendered] = useState(''), [difference, setDifference] = useState<'not-on-statement' | 'amount-differs'>('not-on-statement'), [statement, setStatement] = useState('');
  useEffect(() => { heading.current?.focus(); }, []);
  const review = kind === 'verify' && (payment.referenceUses.length > 0 || request.code === 'DUPLICATE_REFERENCE_REVIEW' || (!!text && request.code === 'APPROVAL_AUTH_FAILED'));
  const [needsReview, setNeedsReview] = useState(review); useEffect(() => { if (review) setNeedsReview(true); }, [review]);
  const reason = text.trim(), long = reason.length >= 3, approved = !!approver.trim() && !!password, amountPaise = amount(paying), tenderedPaise = amount(tendered), statementPaise = amount(statement);
  const replacementReady = replace === 'none' || (!!amountPaise && (replace === 'upi' || (tenderedPaise !== null && tenderedPaise >= amountPaise)));
  const ready = connected && !request.attempt && (kind === 'verify' ? !!channel && checked && (!needsReview || (long && approved)) : kind === 'reject' ? long && checked : kind === 'reverse' ? long && checked && approved && replacementReady : long && (difference === 'not-on-statement' || !!statementPaise));
  const label = `${money(payment.amountPaise)} on ${payment.invoiceNumber}`;
  async function submit() {
    if (!ready) return; const base = { paymentId: payment.id, expectedVersion: payment.version }, credential = (binding: Parameters<typeof api.approve>[2]) => ({ approver, password, binding }); setPassword('');
    if (kind === 'verify') await request.submit('confirm', { ...base, channel, reference: reference.trim() || null, note: needsReview ? null : reason || null, reuseReview: needsReview ? reason : null, verified: true }, `verify UPI ${label}`, needsReview ? credential(reuseBinding(payment, reason)) : null);
    else if (kind === 'reject') await request.submit('reject', { ...base, reason, confirmed: true }, `mark UPI ${label} not received`);
    else if (kind === 'difference') await request.submit('report-difference', { difference, paymentId: payment.id, statementPaise: difference === 'amount-differs' ? statementPaise : null, reference: null, note: reason }, `statement difference for ${label}`);
    else { const replacement: Replacement | null = replace === 'none' ? null : replace === 'cash' ? { method: 'cash', amountPaise: amountPaise!, tenderedPaise: tenderedPaise! } : { method: 'upi', amountPaise: amountPaise!, reference: reference.trim() || null }; await request.submit('reverse', { ...base, reason, replacement, entryMistake: true }, `correct ${label}`, credential(reversalBinding(payment, reason, replacement))); }
  }
  const titles = { verify: 'Verify this UPI payment', reject: 'Mark as not received', reverse: 'Correct a mistaken entry', difference: 'Record a statement difference' };
  const refField = <Field id="action-reference" label={kind === 'verify' ? 'Reference seen in the app (optional)' : 'UPI reference (optional)'} error={fields.reference ?? fields['replacement.reference']} hint={payment.reference && kind === 'verify' ? `Recorded reference: ${payment.reference}.` : 'As shown in the merchant or bank app.'}>{props => <input {...props} autoComplete="off" maxLength={60} value={reference} onChange={event => setReference(event.target.value)} />}</Field>;
  return <fieldset disabled={request.busy || !!request.attempt} className="payment-action"><legend ref={heading} tabIndex={-1}>{titles[kind]}</legend>
    <p>{methodLabel[payment.method]} {label}{payment.reference ? ` · reference ${payment.reference}` : ''}.</p>
    {kind === 'verify' && <>
      <Field id="action-channel" label="Where did you see the money arrive?" error={fields.channel} hint="Use the restaurant’s own account. A customer’s screenshot is not enough.">{props => <select {...props} value={channel} onChange={event => setChannel(event.target.value as UpiChannel)}><option value="">Choose where you checked</option>{Object.entries(upiChannels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select>}</Field>
      {refField}
      {needsReview && <p className="ab-banner">This reference is already recorded on {payment.referenceUses.length ? payment.referenceUses.map(use => use.invoiceNumber).join(', ') : 'another payment'}. Confirm only if two separate amounts arrived. Owner approval is needed.</p>}
      <Field id="action-text" label={needsReview ? 'How do you know this is a separate payment?' : 'Note (optional)'} error={fields.reuseReview ?? fields.note} hint={needsReview ? 'Required. Kept with the payment.' : 'Anything useful for later checks.'}>{props => <input {...props} maxLength={300} value={text} onChange={event => setText(event.target.value)} />}</Field>
      {needsReview && <OwnerApproval id="action" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />}
      <label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />I saw {money(payment.amountPaise)} arrive in the restaurant’s account.</label>
    </>}
    {kind === 'reject' && <><Field id="action-text" label="Reason" error={fields.reason} hint="Required. The entry stays on record and the balance can be paid another way.">{props => <input {...props} maxLength={500} value={text} onChange={event => setText(event.target.value)} />}</Field><label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />I checked the restaurant’s account and this money did not arrive.</label></>}
    {kind === 'reverse' && <>
      <p>Use this only when the entry itself was wrong, such as the wrong amount or method. To give money back to a customer, use Credits and refunds instead.</p>
      <Field id="action-text" label="What was wrong?" error={fields.reason} hint="Required. The original entry is kept with this reason.">{props => <input {...props} maxLength={500} value={text} onChange={event => setText(event.target.value)} />}</Field>
      <Field id="action-replace" label="Correct entry" hint="The replacement is linked to the original. A UPI replacement still needs verification.">{props => <select {...props} value={replace} onChange={event => { setReplace(event.target.value as typeof replace); setChecked(false); }}><option value="none">No payment was made</option><option value="cash">Cash</option><option value="upi">UPI</option></select>}</Field>
      {replace !== 'none' && <Field id="action-amount" label="Correct amount (INR)" error={fields['replacement.amountPaise'] ?? fields.amountPaise ?? (paying && !amountPaise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint="No more than the invoice still needs.">{props => <input {...props} inputMode="decimal" value={paying} onChange={event => { setPaying(event.target.value); setChecked(false); }} />}</Field>}
      {replace === 'cash' && <Field id="action-tendered" label="Cash given by the customer (INR)" error={fields.tenderedPaise ?? (tenderedPaise !== null && amountPaise !== null && tenderedPaise < amountPaise ? 'Less than the correct amount.' : undefined)} hint={tenderedPaise !== null && amountPaise !== null && tenderedPaise >= amountPaise ? `Change ${money(tenderedPaise - amountPaise)}.` : 'At least the correct amount.'}>{props => <input {...props} inputMode="decimal" value={tendered} onChange={event => { setTendered(event.target.value); setChecked(false); }} />}</Field>}
      {replace === 'upi' && refField}
      <OwnerApproval id="action" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />
      <label className="catalogue-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />The entry was a mistake. No money is being given back.</label>
    </>}
    {kind === 'difference' && <>
      <Field id="action-difference" label="What is different?" hint="This does not change the payment. It stays open until someone resolves it.">{props => <select {...props} value={difference} onChange={event => setDifference(event.target.value as typeof difference)}>{(['not-on-statement', 'amount-differs'] as const).map(value => <option key={value} value={value}>{differenceKinds[value]}</option>)}</select>}</Field>
      {difference === 'amount-differs' && <Field id="action-statement" label="Amount on the statement (INR)" error={fields.statementPaise ?? (statement && !statementPaise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint={`Recorded here as ${money(payment.amountPaise)}.`}>{props => <input {...props} inputMode="decimal" value={statement} onChange={event => setStatement(event.target.value)} />}</Field>}
      <Field id="action-text" label="Details" error={fields.note} hint="Required. For example, which statement you checked.">{props => <input {...props} maxLength={500} value={text} onChange={event => setText(event.target.value)} />}</Field>
    </>}
    <div className="form-actions"><button className="ab-btn ab-btn--primary" disabled={!ready} onClick={() => { void submit(); }}>{{ verify: 'Confirm receipt', reject: 'Mark not received', reverse: 'Reverse this entry', difference: 'Record difference' }[kind]}</button><button className="ab-btn" onClick={onCancel}>Back</button></div>
  </fieldset>;
}
