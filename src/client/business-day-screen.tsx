import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import { cutoffDueAt, openBusinessDaySchema, type BusinessDayView, type OpenBusinessDayInput } from '../shared/business-day-contracts';
import { formatHundredths, parseHundredths } from '../shared/settings-contracts';
import { api, ApiError } from './api';

const DayMoney = lazy(() => import('./day-close').then(module => ({ default: module.DayMoney })));
const showTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
type HeldOpening = { key: string; body: OpenBusinessDayInput };
export function BusinessDayScreen({ session, connected, onSessionChanged, onDayChanged, onReviewBackups }: { session: SessionView; connected: boolean; onReviewBackups: (() => void) | null; onSessionChanged: () => void; onDayChanged: (date: string | null) => void }) {
  const [view, setView] = useState<BusinessDayView | null>(null);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(''); const [float, setFloat] = useState(''); const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [errors, setErrors] = useState<Record<string, string>>({});
  const [held, setHeld] = useState<HeldOpening | null>(null); const [readFailed, setReadFailed] = useState(false);
  const result = useRef<HTMLDivElement>(null); const generation = useRef(0);
  const dirty = !!date || !!float || confirmed;
  const frozen = busy || loading || held !== null || !connected || readFailed || !view?.canOpen;
  function failure(caught: unknown) {
    if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
    return caught instanceof ApiError ? caught.message : 'The local service could not confirm the business day.';
  }
  async function load() {
    const current = ++generation.current; setLoading(true); setError('');
    try { const next = await api.businessDay(); if (current !== generation.current) return; setView(next); setReadFailed(false); if (!next.active) setMessage(''); onDayChanged(next.active?.tradingDate ?? null); }
    catch (caught) { if (current === generation.current) { setReadFailed(true); onDayChanged(null); setError(failure(caught)); } }
    finally { if (current === generation.current) setLoading(false); }
  }
  useEffect(() => { void load(); return () => { generation.current++; }; }, []);
  const previouslyConnected = useRef(connected);
  useEffect(() => { if (previouslyConnected.current && !connected) setReadFailed(true); previouslyConnected.current = connected; }, [connected]);
  useEffect(() => {
    if (!connected || (!view?.active && !view?.lastClose)) return;
    // The copy made at closing normally finishes within seconds, so look again soon while it is outstanding.
    const timer = window.setInterval(() => { void load(); }, view.lastClose?.backup.state === 'pending' ? 5_000 : 30_000);
    return () => window.clearInterval(timer);
  }, [view?.active?.id, view?.lastClose?.id, view?.lastClose?.backup.state, connected]);
  const quiet = useRef(true); quiet.current = connected && !busy && !held;
  useEffect(() => { const update = () => { if (quiet.current) void load(); }; window.addEventListener('rms:day-changed', update); return () => window.removeEventListener('rms:day-changed', update); }, []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty || held) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, held]);
  function reload() {
    if ((dirty || held) && !window.confirm('Discard opening edits and check the saved business day? An unconfirmed opening may already be saved.')) return;
    setDate(''); setFloat(''); setConfirmed(false); setHeld(null); setErrors({}); setMessage(''); void load();
  }
  async function send(opening: HeldOpening) {
    setBusy(true); setError(''); setMessage(''); setErrors({});
    try {
      const saved = await api.openBusinessDay(opening.body, session.csrfToken, opening.key);
      setView(previous => { if (!previous) return previous; const due = cutoffDueAt(saved); return { ...previous, active: saved, version: saved.version, canOpen: false, canClose: previous.closeRestriction === null, reminderDueAt: due, reminderDue: due !== null && previous.serverTime >= due }; });
      onDayChanged(saved.tradingDate); setHeld(null); setDate(''); setFloat(''); setConfirmed(false); setReadFailed(false);
      setMessage(`Business day ${saved.tradingDate} saved. Opening cash INR ${formatHundredths(saved.openingFloatPaise)}.`);
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status >= 500) { setHeld(opening); setError('Opening not confirmed. Retry the same opening or reload to check whether it was saved.'); }
      else { setHeld(null); setErrors(caught.fieldErrors); setError(caught.code === 'INVALID_TRADING_DATE' ? 'The trading date was rejected. Reload to review the current allowed dates before opening.' : failure(caught)); if (caught.status === 409 || caught.code === 'INVALID_TRADING_DATE') setReadFailed(true); if (caught.code === 'CSRF_REJECTED') onSessionChanged(); }
    } finally { setBusy(false); window.requestAnimationFrame(() => result.current?.focus()); }
  }
  function submit(event: FormEvent) {
    event.preventDefault(); if (frozen || !view) return;
    let amount: number | null = null;
    try { amount = parseHundredths(float); } catch { /* Shared validation below presents the field error. */ }
    const parsed = openBusinessDaySchema.safeParse({ tradingDate: date, openingFloatPaise: amount, confirmed, expectedVersion: view.version, expectedSettingsVersion: view.settingsVersion, expectedEffectiveSettingsVersion: view.effectiveSettingsVersion });
    if (!parsed.success) { const fields: Record<string, string> = {}; for (const issue of parsed.error.issues) fields[issue.path.join('.')] ??= issue.path[0] === 'openingFloatPaise' ? 'Enter counted cash with at most two decimal places, including 0.00 if none.' : issue.message; setErrors(fields); setError('Check the trading date, counted cash and confirmation.'); result.current?.focus(); return; }
    void send({ key: crypto.randomUUID(), body: parsed.data });
  }
  const day = view?.active;
  return <section className="ab-panel business-day-screen" aria-labelledby="business-day-heading" aria-busy={busy || loading}>
    <div className="section-heading"><h2 className="ab-panel-title" id="business-day-heading">Business day</h2><button type="button" className="ab-btn" disabled={busy || loading || !connected} onClick={reload}>Reload business day</button></div>
    {loading && <p role="status">Checking business day…</p>}
    {!connected && <p className="ab-banner notice-banner">Local service disconnected. Reconnect and reload to verify the day.</p>}
    <div ref={result} tabIndex={-1}>{error && <div role="alert" className="ab-banner staff-error">{error}{Object.keys(errors).length > 0 && <ul>{Object.entries(errors).map(([key, value]) => <li key={key}>{key === 'openingFloatPaise' ? 'Counted opening cash' : key === 'tradingDate' ? 'Trading date' : 'Confirmation'}: {value}</li>)}</ul>}</div>}{message && <p role="status">{message}</p>}</div>
    {held && <div className="ab-banner notice-banner"><p>These date and cash values are held until the save is confirmed.</p><button type="button" className="ab-btn ab-btn--primary" disabled={busy || loading || !connected} onClick={() => { void send(held); }}>Retry same opening</button></div>}
    {day ? <>
      <div className="card-top"><h3 className="ab-panel-title">Trading date {day.tradingDate}</h3><span className="ab-badge">TEST DAY · OPEN</span></div>
      {readFailed && <p>The displayed opening is the last confirmed record. Reload to verify current status.</p>}
      <dl className="settings-details"><dt>Counted opening cash</dt><dd className="day-amount">INR {formatHundredths(day.openingFloatPaise)}</dd><dt>Opened by</dt><dd>{day.openerName}</dd><dt>Opened at</dt><dd>{showTime(day.openedAt)}</dd><dt>Opening settings</dt><dd>{day.settingsVersion === null ? 'Unconfigured development policy' : `Revision ${day.settingsVersion}`}</dd></dl>
      {view?.reminderDueAt ? <div className="ab-banner notice-banner" role={view.reminderDue ? 'status' : undefined}><strong>{view.reminderDue ? 'Cutoff reminder reached.' : 'Cutoff reminder scheduled.'}</strong><p>{showTime(view.reminderDueAt)}. The trading date stays {day.tradingDate}; this reminder never closes the day.</p></div> : <p>Cutoff reminder is not configured. Midnight never closes or changes this day.</p>}
      <p>This is an isolated test opening.</p>
    </> : view && <>
      <p>{readFailed ? 'The last check found no open day. Reload to verify before opening.' : 'No business day is open. Choose the trading date and enter the cash counted for this opening.'}</p>
    </>}
    {/* The close result, a failed backup and carried work come before the next opening. */}
    {view && <Suspense fallback={<p role="status">Loading the cash drawer…</p>}><DayMoney session={session} connected={connected} view={view} stale={readFailed} onChanged={() => { void load(); }} onSessionChanged={onSessionChanged} onReviewBackups={onReviewBackups} /></Suspense>}
    {view && !day && <>
      {view.openingRestriction && <p className="ab-banner notice-banner">{view.openingRestriction}</p>}
      <p>Test opening only. Allowed dates: {view.earliestTradingDate} to {view.serverLocalDate} (IST). The date is explicit and may continue after midnight.</p>
      {view.policy.pending.length > 0 && <ul>{view.policy.pending.map(item => <li key={item}>{item}</li>)}</ul>}
      {view.lastClose?.cash && <p>The last close, for {view.lastClose.tradingDate}, counted INR {formatHundredths(view.lastClose.cash.countedPaise)}.{view.lastClose.tradingDate === view.serverLocalDate ? ' Opening the same date again starts a separate day; the closed one stays closed.' : ''}</p>}
      {view.suggestedFloatPaise !== null && <p>Configured float reference: INR {formatHundredths(view.suggestedFloatPaise)}. Enter the cash actually counted.</p>}
      <form onSubmit={submit} noValidate>
        <fieldset disabled={frozen}>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="opening-date">Trading date (IST)</label><input className="ab-input" id="opening-date" type="date" min={view.earliestTradingDate} max={view.serverLocalDate} value={date} aria-invalid={!!errors.tradingDate} aria-describedby="opening-date-help" onChange={event => { setDate(event.target.value); setConfirmed(false); }} /><p id="opening-date-help">{errors.tradingDate ?? 'Select the restaurant trading date explicitly.'}</p></div>
            <div className="form-field"><label htmlFor="opening-float">Counted opening cash (INR)</label><input className="ab-input" id="opening-float" inputMode="decimal" value={float} aria-invalid={!!errors.openingFloatPaise} aria-describedby="opening-float-help" onChange={event => { setFloat(event.target.value); setConfirmed(false); }} /><p id="opening-float-help">{errors.openingFloatPaise ?? 'Use at most two decimal places. Enter 0.00 if no cash float.'}</p></div>
          </div>
          <label className="catalogue-check" htmlFor="opening-confirm"><input type="checkbox" id="opening-confirm" checked={confirmed} aria-invalid={!!errors.confirmed} aria-describedby="opening-confirm-help" onChange={event => setConfirmed(event.target.checked)} />I confirm the trading date and counted opening cash.</label>
          <p id="opening-confirm-help">{errors.confirmed ?? 'The saved opening date and cash become a permanent record.'}</p>
          <div className="form-actions"><button type="submit" className="ab-btn ab-btn--primary">{busy ? 'Saving opening…' : 'Open test business day'}</button></div>
        </fieldset>
      </form>
    </>}
  </section>;
}
