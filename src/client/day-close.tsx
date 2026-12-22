import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import type { BusinessDayView } from '../shared/business-day-contracts';
import { closeBinding, closeItemKinds, movementBinding, movementCategories, movementCorrectionBinding, movementLabel, type CashMovement, type CashView, type CloseBackup, type CloseItem, type ClosePreview, type CloseRecord, type CloseSummary, type DrawerCash, type MovementInput, type MovementKind } from '../shared/day-close-contracts';
import { formatPaise, parsePaise } from '../shared/money';
import { parseHundredths } from '../shared/settings-contracts';
import { api } from './api';
import { Modal } from './modal';
import { Field, HeldRequest, OwnerApproval, paymentTime } from './payment-dialog';
import { usePaymentRequest } from './payment-request';

const money = (paise: number) => `${paise < 0 ? '-' : ''}INR ${formatPaise(Math.abs(paise))}`;
const amount = (text: string) => { try { return parsePaise(text); } catch { return null; } };
/** Counted cash may be zero, but never blank. */
const count = (text: string) => { try { return parseHundredths(text.trim()); } catch { return null; } };
const difference = (paise: number) => paise === 0 ? 'Exact' : paise < 0 ? `Short by ${money(-paise)}` : `Over by ${money(paise)}`;
const backupLabel: Record<CloseBackup['state'], [string, string]> = { pending: ['Backup not finished', 'warning'], verified: ['Backed up', 'success'], failed: ['Backup failed', 'danger'], 'verified-later': ['Backed up later', 'success'] };
const BackupBadge = ({ backup }: { backup: CloseBackup }) => <span className="ab-badge" data-tone={backupLabel[backup.state][1]}>{backupLabel[backup.state][0]}</span>;
type Request = ReturnType<typeof usePaymentRequest>;

function DrawerFigures({ drawer, label }: { drawer: DrawerCash; label: string }) {
  return <dl className="bill-totals" aria-label={label}>
    <div><dt>Opening cash</dt><dd>{money(drawer.openingFloatPaise)}</dd></div><div><dt>Cash from bills</dt><dd>{money(drawer.collectedPaise)}</dd></div>
    {drawer.earlierDayPaise !== 0 && <div><dt>Less corrections to earlier days</dt><dd>{money(-drawer.earlierDayPaise)}</dd></div>}
    <div><dt>Cash put in</dt><dd>{money(drawer.paidInPaise)}</dd></div><div><dt>Cash refunds handed over</dt><dd>{money(-drawer.refundedPaise)}</dd></div><div><dt>Cash taken out</dt><dd>{money(-drawer.paidOutPaise)}</dd></div>
    <div className="bill-total"><dt>Should be in the drawer</dt><dd>{money(drawer.expectedPaise)}</dd></div>
  </dl>;
}
function ItemRow({ item, children }: { item: CloseItem; children?: React.ReactNode }) {
  return <article className="payment-row" data-kind={item.kind}><div className="payment-row-main"><strong>{item.reference}</strong><span className="ab-badge" data-tone="warning">{closeItemKinds[item.kind]}</span>{item.amountPaise > 0 && <strong className="ab-money">{money(item.amountPaise)}</strong>}</div><p className="ab-muted">{item.detail}{item.carriedFrom ? ` · open since business day ${item.carriedFrom}` : ''}</p>{children}</article>;
}

/** Cash in and out, closing, what was carried over and earlier closes. Every figure comes back from the local service. */
export function DayMoney({ session, connected, view, stale, onChanged, onSessionChanged, onReviewBackups }: { session: SessionView; connected: boolean; view: BusinessDayView; stale: boolean; onChanged: () => void; onSessionChanged: () => void; onReviewBackups: (() => void) | null }) {
  const [cash, setCash] = useState<CashView | null>(null), [loadError, setLoadError] = useState(''), [notice, setNotice] = useState(''), [form, setForm] = useState(0), [dirty, setDirty] = useState(false);
  const [closing, setClosing] = useState(false), [opened, setOpened] = useState<string | null>(null), ticket = useRef(0), region = useRef<HTMLDivElement>(null);
  const request = usePaymentRequest(session, connected, onSessionChanged, async (result, intent) => {
    setNotice(result.kind === 'close' ? `Business day ${result.tradingDate} is closed. ${difference(result.variancePaise)}. A backup was asked for; check below that it finished.` : intent.operation === 'correct-cash-movement' ? 'The entry is cancelled. Both records are kept.' : result.kind === 'movement' ? 'Cash movement recorded.' : 'The held request was recorded.');
    setForm(value => value + 1); setDirty(false); if (result.kind === 'close') setClosing(false); await load(); onChanged(); window.requestAnimationFrame(() => region.current?.focus());
  });
  const { busy, attempt } = request, day = view.active, frozen = busy || !!attempt || !connected || stale, counting = closing && !!day;
  async function load() { const mine = ++ticket.current; setLoadError(''); try { const next = await api.cash(); if (mine === ticket.current) setCash(next); } catch (caught) { if (mine === ticket.current) { setLoadError('The cash drawer could not be loaded.'); request.report(caught); } } }
  useEffect(() => { void load(); }, [day?.id]);
  useEffect(() => { const update = () => { if (connected && !busy) void load(); }; window.addEventListener('rms:day-changed', update); window.addEventListener('rms:orders-changed', update); return () => { window.removeEventListener('rms:day-changed', update); window.removeEventListener('rms:orders-changed', update); }; }, [connected, busy]);
  useEffect(() => { const warn = (event: BeforeUnloadEvent) => { if (dirty || attempt) { event.preventDefault(); event.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty, attempt]);
  // The day can end under an open dialog: closed on another device, or closed by a request whose reply was lost. That request stays visible here.
  useEffect(() => { if (closing && !day) { setClosing(false); setDirty(false); if (!busy && !attempt) setNotice('This business day was closed on another device.'); } }, [closing, day?.id]);
  useEffect(() => { if (day) setNotice(''); }, [day?.id]);
  const last = view.lastClose;
  return <div className="day-money">
    <div ref={region} tabIndex={-1}>{notice && <p className="result-banner" role="status">{notice}</p>}</div>
    {!counting && (request.error || loadError) && <div className="ab-banner staff-error" role="alert">{request.error || loadError}</div>}
    {!counting && <HeldRequest request={request} connected={connected} />}
    {last?.backup.state === 'failed' && <div className="ab-banner staff-error" role="alert"><strong>The backup after closing {last.tradingDate} failed.</strong><p>The close itself is saved. {last.backup.detail}</p>{onReviewBackups ? <button type="button" className="ab-btn" onClick={onReviewBackups}>Review backups and try again</button> : <p>Tell the owner now; the owner can make a new backup in Settings.</p>}</div>}
    {view.carried.length > 0 && <section className="payment-list" aria-label="Carried over from the last close"><h3 className="ab-panel-title">Carried over from the last close · {view.carried.length}</h3><p>{day ? 'Finish these today. They will be listed again at the next close until they are settled.' : 'Open the next day to finish these.'}</p>{view.carried.map(item => <ItemRow key={item.kind + item.id} item={item}><p>{item.responsible} is responsible · {item.reason}</p></ItemRow>)}</section>}
    {day && cash?.day?.id === day.id && <section className="payment-list" aria-label="Cash drawer"><h3 className="ab-panel-title">Cash drawer</h3>
      {cash.drawer ? <DrawerFigures drawer={cash.drawer} label="Expected cash" /> : <p>The owner sees the expected cash. You can record cash put in or taken out.</p>}
      <MovementForm key={`movement-${form}`} dayId={day.id} limitPaise={cash.approvalLimitPaise} request={request} frozen={frozen} onTyped={setDirty} />
      {cash.movements.map(movement => <MovementRow key={movement.id + form} movement={movement} request={request} frozen={frozen} onTyped={setDirty} />)}
    </section>}
    {day && (view.canClose ? <div className="form-actions"><button type="button" className="ab-btn ab-btn--primary" disabled={!connected || stale || busy} onClick={() => { request.clear(); setNotice(''); setClosing(true); }}>Count cash and close the day</button></div> : view.closeRestriction && <p>{view.closeRestriction}</p>)}
    {last && <section className="payment-list" aria-label="Last close"><h3 className="ab-panel-title">Last close</h3><CloseRow close={last} onOpen={() => setOpened(last.id)} canOpen={!!last.cash && connected} /></section>}
    {last && <PastCloses key={last.id} skip={last.id} connected={connected} onOpen={setOpened} onError={request.report} />}
    {day && <CloseDialog open={closing} dayId={day.id} session={session} connected={connected} request={request} onTyped={setDirty} onClose={() => { request.clear(); setClosing(false); setDirty(false); }} />}
    <CloseRecordDialog id={opened} onClose={() => setOpened(null)} onError={request.report} />
  </div>;
}

function MovementForm({ dayId, limitPaise, request, frozen, onTyped }: { dayId: string; limitPaise: number | null; request: Request; frozen: boolean; onTyped: (typed: boolean) => void }) {
  const [kind, setKind] = useState<MovementKind>('paid-out'), [category, setCategory] = useState(''), [value, setValue] = useState(''), [reason, setReason] = useState(''), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  const paise = amount(value), approval = limitPaise === null || (paise !== null && paise > limitPaise), ready = !frozen && !!paise && !!category && reason.trim().length >= 3 && (!approval || (!!approver.trim() && !!password));
  function record() {
    if (!ready || !paise) return; const input: MovementInput = { dayId, kind, category, amountPaise: paise, reason: reason.trim(), confirmed: true }, credential = password; setPassword('');
    void request.submit('cash-movement', input, `${money(paise)} ${kind === 'paid-in' ? 'put in' : 'taken out'}`, approval ? { approver, password: credential, binding: movementBinding(input) } : null);
  }
  return <details className="day-details"><summary>Put cash in or take cash out</summary><fieldset disabled={frozen}><p>For change, supplies or a bank deposit. Never use this for a bill or a refund.</p>
    <div className="payment-methods" role="group" aria-label="Direction">{(['paid-out', 'paid-in'] as const).map(option => <button key={option} type="button" className="ab-chip" aria-pressed={kind === option} onClick={() => { setKind(option); setCategory(''); }}>{option === 'paid-in' ? 'Put in' : 'Take out'}</button>)}</div>
    <div className="form-grid">
      <Field id="movement-category" label="What is it for?" error={request.fields.category} hint="Choose one.">{props => <select {...props} value={category} onChange={event => { setCategory(event.target.value); onTyped(true); }}><option value="">Choose a purpose</option>{Object.entries(movementCategories[kind]).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>}</Field>
      <Field id="movement-amount" label="Amount (INR)" error={request.fields.amountPaise ?? (value && !paise ? 'Enter an amount above zero with at most two decimal places.' : undefined)} hint={limitPaise === null ? 'No limit is set, so the owner approves every entry.' : `Above ${money(limitPaise)} the owner must approve.`}>{props => <input {...props} inputMode="decimal" autoComplete="off" value={value} onChange={event => { setValue(event.target.value); onTyped(true); }} />}</Field>
    </div>
    <Field id="movement-reason" label="Reason" error={request.fields.reason} hint="Required. Kept with the record.">{props => <input {...props} maxLength={200} value={reason} onChange={event => { setReason(event.target.value); onTyped(true); }} />}</Field>
    {approval && <OwnerApproval id="movement" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />}
    <button type="button" className="ab-btn ab-btn--primary" disabled={!ready} onClick={record}>{paise ? `Record ${money(paise)} ${kind === 'paid-in' ? 'put in' : 'taken out'}` : 'Record cash movement'}</button>
  </fieldset></details>;
}
function MovementRow({ movement, request, frozen, onTyped }: { movement: CashMovement; request: Request; frozen: boolean; onTyped: (typed: boolean) => void }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState(''), [approver, setApprover] = useState(''), [password, setPassword] = useState(''), name = `${money(movement.amountPaise)} ${movement.kind === 'paid-in' ? 'put in' : 'taken out'}`;
  function cancel() { const text = reason.trim(), credential = password; setPassword(''); void request.submit('correct-cash-movement', { movementId: movement.id, reason: text, confirmed: true }, `cancel ${name}`, { approver, password: credential, binding: movementCorrectionBinding(movement, text) }); }
  return <article className="payment-row"><div className="payment-row-main"><strong>{movement.correctsId ? 'Cancels an entry' : movement.kind === 'paid-in' ? 'Cash put in' : 'Cash taken out'}</strong>{movement.correctedById && <span className="ab-badge">Cancelled</span>}<strong className="ab-money">{money(movement.amountPaise)}</strong></div>
    <p className="ab-muted">{movementLabel(movement.kind, movement.category)} · {movement.reason} · {movement.by}, {paymentTime(movement.at)}{movement.approvedBy ? ` · approved by ${movement.approvedBy}` : ''}</p>
    {!movement.correctsId && !movement.correctedById && (open ? <fieldset disabled={frozen}><legend>Cancel this entry</legend><Field id={`undo-${movement.id}`} label="Why was it wrong?" error={request.fields.reason} hint="Required. Record the right amount as a new entry afterwards.">{props => <input {...props} maxLength={200} value={reason} onChange={event => { setReason(event.target.value); onTyped(true); }} />}</Field><OwnerApproval id={`undo-${movement.id}`} approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} /><div className="form-actions"><button type="button" className="ab-btn ab-btn--primary" disabled={reason.trim().length < 3 || !approver.trim() || !password} onClick={cancel}>Cancel {name}</button><button type="button" className="ab-btn" onClick={() => { setOpen(false); setReason(''); setPassword(''); onTyped(false); }}>Keep entry</button></div></fieldset> : <button type="button" className="ab-btn" disabled={frozen} aria-label={`Entered by mistake: ${name}`} onClick={() => setOpen(true)}>Entered by mistake</button>)}
  </article>;
}

function CloseDialog({ open, dayId, session, connected, request, onTyped, onClose }: { open: boolean; dayId: string; session: SessionView; connected: boolean; request: Request; onTyped: (typed: boolean) => void; onClose: () => void }) {
  const [preview, setPreview] = useState<ClosePreview | null>(null), [checking, setChecking] = useState(false), [counted, setCounted] = useState(''), [responsible, setResponsible] = useState(''), [varianceReason, setVarianceReason] = useState(''), [carryReason, setCarryReason] = useState(''), [confirmed, setConfirmed] = useState(false), [approver, setApprover] = useState(''), [password, setPassword] = useState('');
  const ticket = useRef(0), heading = useRef<HTMLHeadingElement>(null), { busy, attempt, fields } = request, countedPaise = count(counted), frozen = busy || !!attempt || !connected, compared = preview?.countedPaise !== null && preview?.countedPaise !== undefined && preview.countedPaise === countedPaise && (preview.responsible?.id ?? '') === (preview.items.length ? responsible : '');
  async function check(cash: number | null, person: string | null, focus = false) {
    const mine = ++ticket.current; setChecking(true); setConfirmed(false);
    try { const next = await api.closePreview({ dayId, countedPaise: cash, responsibleId: person }, session.csrfToken); if (mine !== ticket.current) return; setPreview(next); if (focus) window.requestAnimationFrame(() => heading.current?.focus()); } catch (caught) { if (mine === ticket.current) { setPreview(null); request.report(caught); } } finally { if (mine === ticket.current) setChecking(false); }
  }
  useEffect(() => { if (!open) return; setPreview(null); setCounted(''); setResponsible(''); setVarianceReason(''); setCarryReason(''); setApprover(''); setPassword(''); void check(null, null); }, [open, dayId]);
  // Something changed while the count was being reviewed: show the new figures under the message.
  useEffect(() => { if (open && request.code === 'PREVIEW_CONFLICT') void check(countedPaise, preview?.items.length ? responsible || null : null); }, [request.code]);
  useEffect(() => { if (open && request.error) document.querySelector<HTMLElement>('#close-day [role=alert]')?.focus(); }, [open, request.error]);
  const typed = (work: () => void) => { work(); setConfirmed(false); onTyped(true); };
  const carrying = !!preview?.items.length, ready = !!preview && compared && !frozen && !checking && !preview.blocked && confirmed && (!carrying || carryReason.trim().length >= 3) && (!preview.varianceNeedsApproval || varianceReason.trim().length >= 3) && (!preview.needsApproval || (!!approver.trim() && !!password));
  function close() {
    if (!ready || !preview || countedPaise === null) return; const variance = preview.varianceNeedsApproval ? varianceReason.trim() : null, carry = carrying ? carryReason.trim() : null, credential = password; setPassword('');
    void request.submit('close', { dayId, countedPaise, responsibleId: carrying ? responsible : null, varianceReason: variance, carryReason: carry, previewToken: preview.token, confirmed: true }, `close business day ${preview.tradingDate}`, preview.needsApproval ? { approver, password: credential, binding: closeBinding(preview, variance, carry) } : null);
  }
  return <Modal open={open} title={`Close business day${preview ? ` ${preview.tradingDate}` : ''}`} id="close-day" busy={busy} wide focusDialog onClose={onClose}>{open && <>
    <p id="close-day-description">Count the drawer, settle or hand over what is still open, then close. A closed day cannot be opened again.</p>
    {!connected && <div className="ab-banner" role="status">Disconnected. The day cannot be closed now.</div>}
    {request.error && <div className="ab-banner staff-error" role="alert" tabIndex={-1}>{request.error}</div>}
    <HeldRequest request={request} connected={connected} />
    {!preview && <p role="status">{checking ? 'Checking what is still open…' : 'The check could not be completed.'}</p>}
    {preview && <>
      <section className="payment-list" aria-label="Still open"><h3 className="ab-panel-title">1. Still open · {preview.items.length}</h3>
        {!carrying && <p>Every bill, payment, refund, table and print is settled.</p>}
        {preview.items.map(item => <ItemRow key={item.kind + item.id} item={item} />)}
        {preview.blocked && <p className="ab-banner notice-banner">Finish these before closing. The owner can allow approved exceptions in Settings, under Printing and day.</p>}
        {carrying && !preview.blocked && <p className="ab-banner notice-banner">Finish what you can now. Anything left needs the owner’s approval and a person who takes it over.</p>}
        {preview.notices.sentOrders > 0 && <p>{preview.notices.sentOrders} order{preview.notices.sentOrders === 1 ? ' was' : 's were'} sent to the kitchen. The RMS does not record food handover yet, so check the kitchen yourself.</p>}
        {preview.notices.printsWaiting > 0 && <p>{preview.notices.printsWaiting} print{preview.notices.printsWaiting === 1 ? ' is' : 's are'} still waiting.</p>}
        {!preview.notices.backup.healthy && <p>Backups: {preview.notices.backup.detail}</p>}
        <button type="button" className="ab-btn" disabled={frozen || checking} onClick={() => { request.clear(); void check(null, null); }}>Check again</button>
      </section>
      {!preview.blocked && <section className="payment-list" aria-label="Count the drawer"><h3 className="ab-panel-title">2. Count the drawer</h3><fieldset disabled={frozen}>
        <div className="form-grid">
          <Field id="close-counted" label="Cash counted (INR)" error={fields.countedPaise ?? (counted && countedPaise === null ? 'Enter the cash counted with at most two decimal places.' : undefined)} hint="Everything in the drawer, including the opening cash. Enter 0.00 if it is empty.">{props => <input {...props} inputMode="decimal" autoComplete="off" value={counted} onChange={event => typed(() => setCounted(event.target.value))} />}</Field>
          {carrying && <Field id="close-responsible" label="Who takes over the open work?" error={fields.responsibleId} hint="They see it on the next day until it is settled.">{props => <select {...props} value={responsible} onChange={event => typed(() => setResponsible(event.target.value))}><option value="">Choose a person</option>{preview.staffOptions.map(staff => <option key={staff.id} value={staff.id}>{staff.name}</option>)}</select>}</Field>}
        </div>
        <button type="button" className="ab-btn" disabled={countedPaise === null || checking || (carrying && !responsible)} onClick={() => { request.clear(); void check(countedPaise, carrying ? responsible : null, true); }}>{checking ? 'Comparing…' : 'Compare with the records'}</button>
      </fieldset></section>}
      {compared && !preview.blocked && preview.variancePaise !== null && <section className="payment-list" aria-label="Review and close"><h3 className="ab-panel-title" ref={heading} tabIndex={-1}>3. Review and close</h3>
        <DrawerFigures drawer={preview.drawer} label="Drawer at close" />
        <div className="payment-due"><span>Counted {money(preview.countedPaise!)}</span><strong>{difference(preview.variancePaise)}</strong></div>
        <dl className="payment-totals"><div><dt>Invoiced, including tax</dt><dd className="ab-money">{money(preview.totals.invoicedPaise)}</dd></div><div><dt>Credit notes</dt><dd className="ab-money">{money(preview.totals.creditedPaise)}</dd></div><div><dt>UPI confirmed</dt><dd className="ab-money">{money(preview.totals.upiPaise)}</dd></div><div><dt>UPI returned</dt><dd className="ab-money">{money(preview.totals.upiRefundedPaise)}</dd></div></dl>
        <fieldset disabled={frozen}>
          {preview.varianceNeedsApproval && <Field id="close-variance" label="Explain the cash difference" error={fields.varianceReason} hint={preview.varianceLimitPaise === null ? 'No limit is set, so any difference needs an explanation and the owner.' : `More than the allowed ${money(preview.varianceLimitPaise)}, so the owner must approve.`}>{props => <input {...props} maxLength={200} value={varianceReason} onChange={event => typed(() => setVarianceReason(event.target.value))} />}</Field>}
          {carrying && <Field id="close-carry" label="Why does the open work stay open?" error={fields.carryReason} hint="Shown with each item on the next day.">{props => <input {...props} maxLength={200} value={carryReason} onChange={event => typed(() => setCarryReason(event.target.value))} />}</Field>}
          {preview.needsApproval && <OwnerApproval id="close" approver={approver} password={password} onApprover={setApprover} onPassword={setPassword} />}
          <label className="catalogue-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />I counted the cash and checked these figures. They cannot be changed after closing.</label>
          <button type="button" className="ab-btn ab-btn--primary" disabled={!ready} onClick={close}>{busy ? 'Closing…' : `Close business day ${preview.tradingDate}`}</button>
        </fieldset></section>}
    </>}
    <button type="button" className="ab-btn" disabled={busy} onClick={onClose}>{attempt ? 'Leave and keep request held' : 'Keep the day open'}</button>
  </>}</Modal>;
}

function CloseRow({ close, canOpen, onOpen }: { close: CloseSummary; canOpen: boolean; onOpen: () => void }) {
  return <article className="payment-row"><div className="payment-row-main"><strong>Business day {close.tradingDate}</strong><BackupBadge backup={close.backup} />{close.cash && <strong className="ab-money">{money(close.cash.countedPaise)}</strong>}</div>
    <p className="ab-muted">Closed {paymentTime(close.closedAt)} by {close.closedBy}{close.approvedBy ? ` · approved by ${close.approvedBy}` : ''}{close.cash ? ` · ${difference(close.cash.variancePaise)}` : ''}{close.carried ? ` · ${close.carried} carried over, ${close.stillOpen} still open` : ''}</p>
    {close.cash && <button type="button" className="ab-btn" disabled={!canOpen} aria-label={`Open the close of ${close.tradingDate}, ${paymentTime(close.closedAt)}`} onClick={onOpen}>Open close record</button>}</article>;
}
function PastCloses({ skip, connected, onOpen, onError }: { skip: string; connected: boolean; onOpen: (id: string) => void; onError: (caught: unknown) => void }) {
  const [closes, setCloses] = useState<CloseSummary[] | null>(null), [before, setBefore] = useState<number | null>(null), [loading, setLoading] = useState(false);
  async function load(cursor?: number) { setLoading(true); try { const next = await api.closes(cursor); setCloses(old => [...cursor ? old ?? [] : [], ...next.closes.filter(close => close.id !== skip)]); setBefore(next.beforeOrdinal); } catch (caught) { onError(caught); } finally { setLoading(false); } }
  return <details className="day-details" onToggle={event => { if (event.currentTarget.open && !closes && connected) void load(); }}><summary>Earlier closes</summary><div className="payment-list">{loading && <p role="status">Loading closes…</p>}{closes && !closes.length && <p>No earlier close.</p>}{closes?.map(close => <CloseRow key={close.id} close={close} canOpen={connected} onOpen={() => onOpen(close.id)} />)}{before && <button type="button" className="ab-btn" disabled={loading || !connected} onClick={() => { void load(before); }}>Load older closes</button>}</div></details>;
}
function CloseRecordDialog({ id, onClose, onError }: { id: string | null; onClose: () => void; onError: (caught: unknown) => void }) {
  const [record, setRecord] = useState<CloseRecord | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { setRecord(null); setFailed(false); if (!id) return; let current = true; api.closeRecord(id).then(next => { if (current) setRecord(next); }, caught => { if (current) { setFailed(true); onError(caught); } }); return () => { current = false; }; }, [id]);
  const s = record?.snapshot;
  return <Modal open={!!id} title={record ? `Close of business day ${record.tradingDate}` : 'Close record'} id="close-record" wide focusDialog onClose={onClose}>{id && <>
    <p id="close-record-description">As saved when the day was closed. Later changes are shown next to each item and never change these figures.</p>
    {!record && <p role="status">{failed ? 'The record could not be loaded. Close this and try again.' : 'Loading the close…'}</p>}
    {record && s && <>
      <p>Opened {paymentTime(record.openedAt)} by {record.openedBy}. Closed {paymentTime(record.closedAt)} by {record.closedBy}{record.approvedBy ? `, approved by ${record.approvedBy}` : ''}.</p>
      <DrawerFigures drawer={s.drawer} label="Drawer when closed" />
      <div className="payment-due"><span>Counted {money(s.countedPaise)}</span><strong>{difference(s.variancePaise)}</strong></div>
      {s.varianceReason && <p>Cash difference: {s.varianceReason}</p>}
      <dl className="payment-totals"><div><dt>Invoiced, including tax</dt><dd className="ab-money">{money(s.totals.invoicedPaise)}</dd></div><div><dt>Credit notes</dt><dd className="ab-money">{money(s.totals.creditedPaise)}</dd></div><div><dt>Cash from bills</dt><dd className="ab-money">{money(s.totals.cashPaise)}</dd></div><div><dt>UPI confirmed</dt><dd className="ab-money">{money(s.totals.upiPaise)}</dd></div><div><dt>UPI returned</dt><dd className="ab-money">{money(s.totals.upiRefundedPaise)}</dd></div><div><dt>UPI not verified</dt><dd className="ab-money">{money(s.totals.pendingPaise)}</dd></div></dl>
      <p>{s.totals.orders} orders, {s.totals.invoices} invoices and {s.totals.creditNotes} credit notes on this day.</p>
      <section className="payment-list" aria-label="Carried over at this close"><h3 className="ab-panel-title">Carried over at this close · {record.items.length}</h3>{!record.items.length && <p>Nothing was left open.</p>}{record.items.map(item => <ItemRow key={item.kind + item.id} item={item}><p>{item.responsible} took it over · {item.reason}</p><p>{item.open ? 'Still open.' : `Settled since${item.lastChange ? ` · last change ${paymentTime(item.lastChange.at)} by ${item.lastChange.by}` : ''}.`}</p></ItemRow>)}</section>
      <section className="payment-list" aria-label="Backup of this close"><h3 className="ab-panel-title">Backup</h3><div className="payment-row-main"><BackupBadge backup={record.backup} /></div><p>{record.backup.detail}{record.backup.at ? ` ${paymentTime(record.backup.at)}.` : ''}</p></section>
    </>}
    <button type="button" className="ab-btn" onClick={onClose}>Close this record</button>
  </>}</Modal>;
}
