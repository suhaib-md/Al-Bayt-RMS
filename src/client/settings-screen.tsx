import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode, type InputHTMLAttributes } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import { emptySettings, formatHundredths, parseHundredths, saveSettingsSchema, type RestaurantSettings, type SaveSettingsInput, type SettingsView, type SettingsRevision } from '../shared/settings-contracts';
import { api, ApiError } from './api';
const BackupPanel = lazy(() => import('./backup-panel').then(module => ({ default: module.BackupPanel })));

const sections = ['Restaurant', 'Tables and hours', 'Printing and day', 'Permissions', 'Tax', 'Backup', 'History'] as const;
type Section = typeof sections[number];
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const showTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
const blank = (value: string) => value.trim() || null;
function fieldLabel(path: string) {
  const labels: Record<string, string> = { origin: 'Configuration source', name: 'Restaurant name', address: 'Restaurant address', phone: 'Contact phone', email: 'Contact email', receiptText: 'Receipt identity text', halalText: 'Halal wording', tables: 'Tables', hours: 'Trading hours', profiles: 'Tax profiles', components: 'Tax components', label: 'Label', id: 'Identifier', capacity: 'Seats', day: 'Weekday', closed: 'Open or closed', open: 'Opens at', close: 'Closes at', zone: 'Zone', active: 'Table status', mode: 'Print configuration', counter: 'Counter printer', kitchen: 'Kitchen printer', kotCopies: 'KOT copies', intervalMinutes: 'Backup interval', hourly: 'Hourly copies kept', daily: 'Daily copies kept', monthly: 'Monthly copies kept', backup: 'Backup policy', billCopies: 'Bill copies', cutoffReminder: 'Day cutoff reminder', clearance: 'Table clearance', carryForward: 'Outstanding work at close', openingFloatPaise: 'Opening float', varianceLimitPaise: 'Cash variance limit', cashMovementApprovalPaise: 'Cash movement approval limit', businessDayCloser: 'Business-day closing', operatorDiscountPaise: 'Discount amount limit', operatorDiscountBps: 'Discount percentage limit', availabilityWriter: 'Availability changes', businessDayOpener: 'Business-day opening', tableSessionWriter: 'Table session changes', orderWriter: 'Order changes', unsentCancellationApproval: 'Unsent cancellation approval', upiVerifier: 'UPI payment verification', cashDrawer: 'Cash drawer', maxLineQuantity: 'Maximum line quantity', tableReleaseException: 'Table release exceptions', openingDateWindowDays: 'Previous trading dates allowed', sentCancellationApproval: 'Cancellation approval', refundApproval: 'Refund approval', financial: 'Financial profile', status: 'Financial profile status', registration: 'Registration status', registrationNumber: 'Registration number', priceBasis: 'Price basis', rounding: 'Rounding rule', roundingTie: 'Rounding ties', rateBps: 'Tax rate', accountant: 'Approving accountant', approvalReference: 'Approval evidence reference', approvedOn: 'Approval date', invoicing: 'Invoice numbering', prefix: 'Invoice series prefix', creditPrefix: 'Credit-note series prefix', firstNumber: 'First invoice number each year', yearStartMonth: 'Financial year starts in', reason: 'Reason for change', effectiveAt: 'Effective time', password: 'Owner password' };
  const parts = path.split('.'); const leaf = parts.at(-1)!;
  const row = parts.find(part => /^\d+$/.test(part));
  const group = parts.includes('tables') ? 'Table' : parts.includes('hours') ? 'Trading hours' : parts.includes('profiles') ? 'Tax profile' : '';
  return `${row && group ? `${group} ${Number(row) + 1} · ` : ''}${labels[leaf] ?? 'Settings'}`;
}

function Numeric({ value, scale = false, optional = false, onChange, ...props }: { value: number | null; scale?: boolean; optional?: boolean; onChange: (value: number | null) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const rendered = value === null || !Number.isFinite(value) ? '' : scale ? formatHundredths(value) : String(value);
  const [entry, setEntry] = useState(rendered);
  useEffect(() => { if (value === null || Number.isFinite(value)) setEntry(previous => {
    try { if ((scale ? parseHundredths(previous) : previous === '' ? null : Number(previous)) === value) return previous; } catch { /* Replaced row or loaded revision. */ }
    return rendered;
  }); }, [value, scale]);
  return <input {...props} className="ab-input" inputMode={scale ? 'decimal' : 'numeric'} value={entry} onChange={event => {
    const raw = event.target.value; setEntry(raw);
    try { onChange(scale ? parseHundredths(raw) ?? (optional ? null : NaN) : raw === '' ? optional ? null : NaN : /^\d+$/.test(raw) ? Number(raw) : NaN); }
    catch { onChange(NaN); }
  }} />;
}

export function SettingsScreen({ session, connected, onSessionChanged, openBackup = 0 }: { session: SessionView; connected: boolean; onSessionChanged: () => void; openBackup?: number }) {
  const [view, setView] = useState<SettingsView | null>(null);
  const [draft, setDraft] = useState<RestaurantSettings>(emptySettings);
  const [generation, setGeneration] = useState(0);
  const [section, setSection] = useState<Section>('Restaurant');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [effective, setEffective] = useState('');
  const [history, setHistory] = useState<SettingsRevision[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historical, setHistorical] = useState<SettingsRevision | null>(null);
  const [attempt, setAttempt] = useState<{ key: string; body: SaveSettingsInput & { approvalToken: string } } | null>(null);
  const alert = useRef<HTMLDivElement>(null);
  const disabled = busy || attempt !== null;
  useEffect(() => { if (openBackup) setSection('Backup'); }, [openBackup]);

  function report(caught: unknown) {
    if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
    setError(caught instanceof ApiError ? caught.message : 'The local service could not be reached. Your changes have not been confirmed.');
    if (caught instanceof ApiError) setErrors(caught.fieldErrors);
  }
  async function load() {
    setLoading(true); setError('');
    try {
      const next = await api.settings(); setView(next);
      setDraft(structuredClone(next.latest?.settings ?? emptySettings())); setGeneration(value => value + 1);
      setDirty(false); setAttempt(null); setReason(''); setPassword(''); setEffective(''); setErrors({});
    } catch (caught) { report(caught); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!dirty && !attempt) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, attempt]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);

  function change(work: (next: RestaurantSettings) => void) {
    setDraft(previous => { const next = structuredClone(previous); work(next); return next; });
    setDirty(true); setMessage(''); setErrors({});
  }
  async function loadHistory(cursor?: number) {
    setHistoryLoading(true); setError('');
    try {
      const next = await api.settingsHistory(cursor);
      setHistory(previous => cursor ? [...previous, ...next.revisions] : next.revisions); setHistoryCursor(next.beforeVersion);
    } catch (caught) { report(caught); }
    finally { setHistoryLoading(false); }
  }
  function select(next: Section) { setSection(next); if (next === 'History') void loadHistory(); }
  function effectiveTime(): string | null {
    if (!effective) return null;
    // The labelled field is always Asia/Kolkata, independent of the browser's time zone.
    return new Date(effective + ':00+05:30').toISOString();
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!view || busy || !connected) return;
    setError(''); setErrors({}); setMessage('');
    let intent = attempt;
    if (!intent) {
      let effectiveAt: string | null;
      try { effectiveAt = effectiveTime(); } catch { setError('Choose a valid effective date and time.'); return; }
      const validation = saveSettingsSchema.safeParse({ expectedVersion: view.version, effectiveAt, reason, settings: draft });
      if (!validation.success) {
        const fields: Record<string, string> = {};
        for (const issue of validation.error.issues) fields[issue.path.join('.')] ??= issue.message;
        setErrors(fields); setError('Check the highlighted settings. Your changes have not been saved.'); return;
      }
      if (!password) { setError('Enter your owner password to approve this revision.'); setErrors({ password: 'Enter your owner password.' }); return; }
      setBusy(true);
      try {
        const approval = await api.approveSettings(session.staff.loginId, password, view.version, validation.data.reason, session.csrfToken);
        intent = { key: crypto.randomUUID(), body: { ...validation.data, approvalToken: approval.approvalToken } };
        setAttempt(intent);
      } catch (caught) { report(caught); setBusy(false); return; }
      finally { setPassword(''); }
    }
    setBusy(true);
    try {
      const saved = await api.saveSettings(intent.body, session.csrfToken, intent.key);
      setAttempt(null); setDirty(false); setReason(''); setEffective('');
      setDraft(structuredClone(saved.settings)); setGeneration(value => value + 1);
      // The write acknowledgement is durable even when a subsequent status refresh fails.
      setView(previous => previous ? { ...previous, version: saved.version, latest: saved } : previous);
      setMessage(`Saved revision ${saved.version}. Effective ${showTime(saved.effectiveAt)}. Trading remains disabled.`);
      try { setView(await api.settings()); } catch { setError('The revision was saved, but current status could not be refreshed. Reload settings to verify the active revision.'); }
    } catch (caught) {
      report(caught);
      if (caught instanceof ApiError && !['DATABASE_BUSY', 'DATABASE_UNAVAILABLE', 'INTERNAL_ERROR'].includes(caught.code)) setAttempt(null);
      else setError('Save outcome is unconfirmed. Reconnect and retry this same save to check its result.');
    } finally { setBusy(false); }
  }
  function field(path: string, label: string, control: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode, hint?: string) {
    const key = path.startsWith('settings.') ? path : `settings.${path}`;
    const fieldError = errors[key] ?? errors[path]; const id = `setting-${path.replaceAll('.', '-')}`;
    return <div className="ab-field"><label className="ab-label" htmlFor={id}>{label}</label>{control({ id, 'aria-invalid': Boolean(fieldError), 'aria-describedby': `${id}-hint${fieldError ? ` ${id}-error` : ''}` })}<span className="ab-hint" id={`${id}-hint`}>{hint ?? 'Leave blank while awaiting client confirmation.'}</span>{fieldError && <span className="ab-error" id={`${id}-error`}>{fieldError}</span>}</div>;
  }
  function input(path: string, label: string, value: string | null, update: (value: string | null) => void, maxLength = 120) {
    return field(path, label, props => <input {...props} className="ab-input" value={value ?? ''} maxLength={maxLength} onChange={event => update(blank(event.target.value))} />);
  }
  function choices(path: string, label: string, value: string, options: [string, string][], update: (value: string) => void, hint?: string) {
    return field(path, label, props => <select {...props} className="ab-input" value={value} onChange={event => update(event.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>, hint ?? 'Pending values do not authorise operational use.');
  }
  function amount(path: string, label: string, value: number | null, update: (value: number | null) => void, percent = false) {
    return field(path, label, props => <Numeric {...props} value={value} scale optional onChange={update} />, percent ? '0–100%; at most two decimal places. Blank means pending.' : 'INR; at most two decimal places. Blank means pending.');
  }
  function backupField(key: 'intervalMinutes' | 'hourly' | 'daily' | 'monthly', label: string, min: number, max: number, hint: string) {
    const value = draft.backup?.[key];
    return field(`backup.${key}`, label, props => <input {...props} className="ab-input" type="number" min={min} max={max} step="1" value={value === undefined || Number.isNaN(value) ? '' : value} onChange={event => change(next => {
      // A partly filled policy is invalid and reported on save; an entirely blank one stays pending.
      const merged = { intervalMinutes: NaN, hourly: NaN, daily: NaN, monthly: NaN, ...next.backup, [key]: event.target.value === '' ? NaN : Number(event.target.value) };
      if (Object.values(merged).every(Number.isNaN)) delete next.backup; else next.backup = merged;
    })} />, hint);
  }
  function invoicingChange(key: 'prefix' | 'firstNumber' | 'yearStartMonth' | 'creditPrefix', value: string | number) {
    change(next => {
      // A partly filled series is invalid and reported on save; an entirely blank one stays pending.
      const merged = { prefix: '', firstNumber: NaN, yearStartMonth: NaN, ...next.invoicing, [key]: value };
      if (!merged.creditPrefix) delete merged.creditPrefix;
      if (!merged.prefix && !merged.creditPrefix && Number.isNaN(merged.firstNumber) && Number.isNaN(merged.yearStartMonth)) delete next.invoicing; else next.invoicing = merged;
    });
  }
  if (loading) return <div className="ab-panel loading-panel" role="status">Loading restaurant settings…</div>;
  if (!view) return <div className="ab-panel"><p role="alert">{error}</p><button className="ab-btn" type="button" onClick={() => void load()}>Retry settings</button></div>;
  return <section className="settings-screen" aria-label="Restaurant settings">
    <div className="ab-panel settings-summary">
      <div className="section-heading"><h2 className="ab-panel-title">Restaurant configuration</h2><span className="ab-badge" data-tone="warning">{view.state === 'unconfigured' ? 'Unconfigured' : view.state === 'test' ? 'Test settings' : 'Client settings stored'}</span></div>
      <div className="settings-status" aria-live="polite"><strong>{busy ? 'Saving…' : attempt ? 'Save outcome unconfirmed' : dirty ? 'Unsaved changes' : message ? 'Saved' : `Active revision: ${view.current?.version ?? 'none'}`}</strong><span>Latest saved revision: {view.version || 'none'} · English · INR · Asia/Kolkata</span></div>
      {view.latest && view.current?.id !== view.latest.id && <p>A future revision is scheduled for {showTime(view.latest.effectiveAt)}. The editor shows that latest revision; earlier settings remain active until then.</p>}
      <p>Awaiting confirmation: {view.pending.join(', ') || 'Production setup and acceptance'}. Saving settings does not activate trading.</p>
    </div>
    {!connected && <div className="ab-banner settings-banner" role="status">Disconnected. Keep your changes open; reconnect before saving. Current settings may be stale.</div>}
    {message && <div className="result-banner" role="status">{message}</div>}
    {error && <div className="ab-banner staff-error" ref={alert} role="alert" tabIndex={-1}><strong>{error}</strong>{Object.entries(errors).length > 0 && <ul>{Object.entries(errors).map(([path, detail]) => <li key={path}>{fieldLabel(path)}: {detail}</li>)}</ul>}{Object.keys(errors).some(path => path.includes('financial')) && <button className="ab-btn" type="button" onClick={() => select('Tax')}>Review tax fields</button>}{error.includes('changed') && <button className="ab-btn" type="button" onClick={() => { if (window.confirm('Replace your unsaved changes with the latest saved settings?')) void load(); }}>Reload and review settings</button>}</div>}
    <nav className="settings-nav" aria-label="Settings sections">{sections.map(name => <button key={name} className="ab-chip" type="button" aria-pressed={section === name} onClick={() => select(name)}>{name}</button>)}</nav>
    {section === 'Backup' && <Suspense fallback={<p role="status">Loading backup status…</p>}><BackupPanel session={session} connected={connected} onSessionChanged={onSessionChanged} /></Suspense>}
    <form onSubmit={event => void submit(event)} noValidate aria-busy={busy} key={generation}>
      <fieldset className="settings-fields" disabled={disabled}>
        <section className="ab-panel settings-section" hidden={section !== 'Restaurant'} aria-labelledby="settings-restaurant">
          <h2 className="ab-panel-title" id="settings-restaurant">Restaurant identity</h2><p>Use confirmed English details for printed documents. Halal wording must not imply independent certification.</p>
          <div className="form-grid">
            {choices('origin', 'Configuration source', draft.origin, [['test', 'Test settings'], ['configured', 'Confirmed client values']], value => change(next => { next.origin = value as RestaurantSettings['origin']; }), 'Confirmed values remain subject to setup verification and acceptance.')}
            {input('identity.name', 'Restaurant name', draft.identity.name, value => change(next => { next.identity.name = value; }))}
            {input('identity.address', 'Restaurant address', draft.identity.address, value => change(next => { next.identity.address = value; }), 300)}
            {input('identity.phone', 'Contact phone', draft.identity.phone, value => change(next => { next.identity.phone = value; }), 40)}
            {input('identity.email', 'Contact email', draft.identity.email, value => change(next => { next.identity.email = value; }))}
            {input('identity.receiptText', 'Receipt identity text', draft.identity.receiptText, value => change(next => { next.identity.receiptText = value; }), 200)}
            {input('identity.halalText', 'Approved halal wording', draft.identity.halalText, value => change(next => { next.identity.halalText = value; }), 200)}
          </div>
        </section>
        <section className="ab-panel settings-section" hidden={section !== 'Tables and hours'} aria-labelledby="settings-tables">
          <h2 className="ab-panel-title" id="settings-tables">Tables and trading hours</h2><p>Labels, seats and zones appear in the table grid. Move rows to change its order. New rows use proposed values; confirm seats and hours before saving.</p>
          {!draft.tables.length && <p>No tables configured.</p>}
          {draft.tables.map((table, index) => <div className="settings-row" key={table.id}>
            <div className="form-grid">
              {input(`tables.${index}.label`, 'Table label', table.label, value => change(next => { next.tables[index].label = value ?? ''; }), 40)}
              {field(`tables.${index}.capacity`, 'Seats', props => <Numeric {...props} value={table.capacity} onChange={value => change(next => { next.tables[index].capacity = value ?? NaN; })} />, '1–100 seats.')}
              {input(`tables.${index}.zone`, 'Zone', table.zone, value => change(next => { next.tables[index].zone = value; }), 40)}
              {choices(`tables.${index}.active`, 'Table status', String(table.active), [['true', 'Active'], ['false', 'Archived']], value => change(next => { next.tables[index].active = value === 'true'; }), 'Archive unused tables; previous revisions keep their labels and capacity.')}
            </div><p className="ab-muted">Grid position {index + 1} · {table.active ? 'Active' : 'Archived'}</p><div className="form-actions">
              <button className="ab-btn" type="button" aria-label={`Move ${table.label} up`} disabled={index === 0} onClick={() => change(next => { [next.tables[index - 1], next.tables[index]] = [next.tables[index], next.tables[index - 1]]; })}>Move up</button>
              <button className="ab-btn" type="button" aria-label={`Move ${table.label} down`} disabled={index === draft.tables.length - 1} onClick={() => change(next => { [next.tables[index], next.tables[index + 1]] = [next.tables[index + 1], next.tables[index]]; })}>Move down</button>
              {!view.latest?.settings.tables.some(saved => saved.id === table.id) && <button className="ab-btn" type="button" aria-label={`Remove unsaved ${table.label}`} onClick={() => change(next => { next.tables.splice(index, 1); })}>Remove unsaved table</button>}
            </div>
          </div>)}
          <button className="ab-btn" type="button" disabled={draft.tables.length >= 100} onClick={() => change(next => { next.tables.push({ id: crypto.randomUUID(), label: `Table ${next.tables.length + 1}`, capacity: 4, zone: null, active: true }); })}>Add table</button>
          <h3 className="settings-subheading">Trading hours</h3><p>Dates and times use Asia/Kolkata. Closing earlier than opening means the following day. Unlisted days are not configured.</p>
          {draft.hours.map((hour, index) => <div className="settings-row" key={index}><div className="form-grid">
            {choices(`hours.${index}.day`, 'Weekday', String(hour.day), weekdays.map((name, day) => [String(day), name]), value => change(next => { next.hours[index].day = Number(value); }))}
            {choices(`hours.${index}.closed`, 'Open or closed', String(hour.closed), [['false', 'Open'], ['true', 'Closed']], value => change(next => { next.hours[index].closed = value === 'true'; next.hours[index].open = value === 'true' ? null : '11:00'; next.hours[index].close = value === 'true' ? null : '23:00'; }), 'Explicit closed days are retained; missing days remain pending.')}
            {field(`hours.${index}.open`, 'Opens at', props => <input {...props} className="ab-input" type="time" disabled={hour.closed} value={hour.open ?? ''} onChange={event => change(next => { next.hours[index].open = blank(event.target.value); })} />, '24-hour local time; not applicable on closed days.')}
            {field(`hours.${index}.close`, 'Closes at', props => <input {...props} className="ab-input" type="time" disabled={hour.closed} value={hour.close ?? ''} onChange={event => change(next => { next.hours[index].close = blank(event.target.value); })} />, '24-hour local time; not applicable on closed days.')}
          </div><button className="ab-btn" type="button" aria-label={`Remove hours for ${weekdays[hour.day]}`} onClick={() => change(next => { next.hours.splice(index, 1); })}>Remove hours</button></div>)}
          <button className="ab-btn" type="button" disabled={draft.hours.length >= 7} onClick={() => change(next => { next.hours.push({ day: [0,1,2,3,4,5,6].find(day => !next.hours.some(hour => hour.day === day)) ?? 0, closed: false, open: '11:00', close: '23:00' }); })}>Add opening interval</button>
        </section>
        <section className="ab-panel settings-section" hidden={section !== 'Printing and day'} aria-labelledby="settings-printing">
          <h2 className="ab-panel-title" id="settings-printing">Printing and business day</h2><p>Printer assignments are configuration only. No printer connection, successful output or hardware approval is claimed.</p>
          <div className="form-grid">
            {choices('printing.mode', 'Print configuration', draft.printing.mode, [['pending', 'Not configured'], ['simulated', 'Simulated test output'], ['device-pending-verification', 'Equipment selected; verification pending']], value => change(next => { next.printing.mode = value as RestaurantSettings['printing']['mode']; }))}
            {input('printing.counter', 'Counter printer reference', draft.printing.counter, value => change(next => { next.printing.counter = value; }))}
            {input('printing.kitchen', 'Kitchen printer reference', draft.printing.kitchen, value => change(next => { next.printing.kitchen = value; }))}
            {choices('printing.paperColumns', 'English print columns', String(draft.printing.paperColumns ?? 42), [['32','32 columns'],['42','42 columns'],['48','48 columns']], value => change(next => { next.printing.paperColumns = Number(value) as 32|42|48; }), 'Development width proposal. Confirm readable English output on the actual printer before activation.')}
            {choices('printing.simulatedOutcome', 'TEST simulator outcome', draft.printing.simulatedOutcome ?? 'accepted', [['accepted','Simulator accepts bytes'],['definite-failure','Definite failure before send'],['uncertain','Timeout after possible send']], value => change(next => { next.printing.simulatedOutcome = value as 'accepted'|'definite-failure'|'uncertain'; }), 'TEST only. Adapter acceptance never proves physical paper output.')}
            {choices('printing.cashDrawer', 'Cash drawer', draft.printing.cashDrawer ?? 'none', [['none','No drawer set up'],['simulated','TEST simulation only']], value => change(next => { next.printing.cashDrawer = value as 'none'|'simulated'; }), 'No drawer has been chosen or tested. The simulation only records when a drawer would open and works only with simulated test output.')}
            {field('printing.kotCopies', 'KOT copies', props => <Numeric {...props} value={draft.printing.kotCopies} onChange={value => change(next => { next.printing.kotCopies = value ?? NaN; })} />, '1–5 copies; confirm against the selected printer.')}
            {field('printing.billCopies', 'Bill copies', props => <Numeric {...props} value={draft.printing.billCopies} onChange={value => change(next => { next.printing.billCopies = value ?? NaN; })} />, '1–5 copies; confirm with the owner.')}
            {field('day.cutoffReminder', 'Day cutoff reminder', props => <input {...props} className="ab-input" type="time" value={draft.day.cutoffReminder ?? ''} onChange={event => change(next => { next.day.cutoffReminder = blank(event.target.value); })} />, 'Reminder only; never automatically closes the day.')}
            {choices('day.clearance', 'Table clearance', draft.day.clearance, [['pending', 'Pending owner decision'], ['staff-confirmed', 'Explicit staff clearance'], ['departure-confirmed', 'Explicit departure confirmation']], value => change(next => { next.day.clearance = value as RestaurantSettings['day']['clearance']; }))}
            {choices('day.carryForward', 'Outstanding work at close', draft.day.carryForward, [['pending', 'Pending owner decision'], ['block', 'Block close'], ['approved-exceptions', 'Require approved exceptions']], value => change(next => { next.day.carryForward = value as RestaurantSettings['day']['carryForward']; }))}
            {amount('day.openingFloatPaise', 'Opening float (INR)', draft.day.openingFloatPaise, value => change(next => { next.day.openingFloatPaise = value; }))}
            {field('day.openingDateWindowDays', 'Previous trading dates allowed (days)', props => <input {...props} className="ab-input" type="number" min="0" max="30" step="1" value={draft.day.openingDateWindowDays ?? ''} onChange={event => change(next => { next.day.openingDateWindowDays = event.target.value === '' ? null : Number(event.target.value); })} />, '0 means today only; blank remains pending. Future dates are always rejected.')}
            {amount('day.varianceLimitPaise', 'Cash variance limit (INR)', draft.day.varianceLimitPaise, value => change(next => { next.day.varianceLimitPaise = value; }))}
            {amount('day.cashMovementApprovalPaise', 'Cash movement approval limit (INR)', draft.day.cashMovementApprovalPaise ?? null, value => change(next => { next.day.cashMovementApprovalPaise = value; }))}
          </div>
        </section>
        <section className="ab-panel settings-section" hidden={section !== 'Permissions'} aria-labelledby="settings-limits">
          <h2 className="ab-panel-title" id="settings-limits">Permission and approval limits</h2><p>Review permission proposals and confirm the final operating policy before activation.</p>
          <div className="form-grid">
            {amount('limits.operatorDiscountPaise', 'Operator discount limit (INR)', draft.limits.operatorDiscountPaise, value => change(next => { next.limits.operatorDiscountPaise = value; }))}
            {amount('limits.operatorDiscountBps', 'Operator discount limit (%)', draft.limits.operatorDiscountBps, value => change(next => { next.limits.operatorDiscountBps = value; }), true)}
            {choices('limits.availabilityWriter', 'Availability changes', draft.limits.availabilityWriter, [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.availabilityWriter = value as RestaurantSettings['limits']['availabilityWriter']; }))}
            {choices('limits.businessDayOpener', 'Business-day opening', draft.limits.businessDayOpener ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.businessDayOpener = value as RestaurantSettings['limits']['businessDayOpener']; }), 'Pending allows only the owner during development. Production activation remains required.')}
            {choices('limits.businessDayCloser', 'Business-day closing', draft.limits.businessDayCloser ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.businessDayCloser = value as RestaurantSettings['limits']['businessDayCloser']; }), 'Who may count the drawer and close the day. Pending allows only the owner. Open work and larger cash differences always need the owner.')}
            {choices('limits.sentCancellationApproval', 'Sent-item cancellation approval', draft.limits.sentCancellationApproval, [['pending', 'Pending owner decision'], ['owner', 'Fresh owner approval']], value => change(next => { next.limits.sentCancellationApproval = value as RestaurantSettings['limits']['sentCancellationApproval']; }))}
            {choices('limits.refundApproval', 'Refund approval', draft.limits.refundApproval, [['pending', 'Pending owner decision'], ['owner', 'Fresh owner approval']], value => change(next => { next.limits.refundApproval = value as RestaurantSettings['limits']['refundApproval']; }))}
            {choices('limits.tableReleaseException', 'Table release exceptions', draft.limits.tableReleaseException ?? 'pending', [['pending', 'Pending owner decision'], ['disabled', 'No exceptions'], ['owner', 'Fresh owner approval']], value => change(next => { next.limits.tableReleaseException = value as RestaurantSettings['limits']['tableReleaseException']; }), 'Pending disables exceptions. Missing work verification can never be overridden.')}
            {choices('limits.tableSessionWriter', 'Table session changes', draft.limits.tableSessionWriter ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.tableSessionWriter = value as RestaurantSettings['limits']['tableSessionWriter']; }), 'Pending permits only the owner during development.')}
            {choices('limits.orderWriter', 'Order changes', draft.limits.orderWriter ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.orderWriter = value as RestaurantSettings['limits']['orderWriter']; }), 'Pending permits only the owner during development.')}
            {choices('limits.unsentCancellationApproval', 'Unsent cancellation approval', draft.limits.unsentCancellationApproval ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Fresh owner approval'], ['none', 'Reason and staff confirmation']], value => change(next => { next.limits.unsentCancellationApproval = value as RestaurantSettings['limits']['unsentCancellationApproval']; }), 'Pending requires fresh owner approval. Sent quantities use a separate amendment workflow.')}
            {choices('limits.upiVerifier', 'UPI payment verification', draft.limits.upiVerifier ?? 'pending', [['pending', 'Pending owner decision'], ['owner', 'Owner only'], ['operator', 'Owner and operators']], value => change(next => { next.limits.upiVerifier = value as RestaurantSettings['limits']['upiVerifier']; }), 'Who may confirm that a UPI payment arrived and close payment exceptions. Pending allows only the owner.')}
            {field('orders.maxLineQuantity', 'Maximum quantity per order line', props => <input {...props} className="ab-input" type="number" min="1" max="999" step="1" value={draft.orders?.maxLineQuantity ?? ''} onChange={event => change(next => { if (event.target.value === '') delete next.orders; else next.orders = { maxLineQuantity: Number(event.target.value) }; })} />, 'Blank remains pending with a development bound of 99. Previously accepted quantities are retained.')}
          </div>
        </section>
        <section className="ab-panel settings-section" hidden={section !== 'Backup'} aria-labelledby="settings-backup">
          <h2 className="ab-panel-title" id="settings-backup">Backup policy</h2><p>How often a verified copy is taken and how many are kept. Leave all four blank to keep the labelled development proposal. The separate destination itself is set up on the RMS computer during installation, not from this screen.</p>
          <div className="form-grid">
            {backupField('intervalMinutes', 'Backup interval (minutes)', 5, 60, '5–60 minutes. Backups must run at least hourly while the service operates.')}
            {backupField('hourly', 'Hourly copies kept', 1, 168, 'Newest copy of each of this many recent hours, 1–168.')}
            {backupField('daily', 'Daily copies kept', 0, 366, 'Newest copy of each of this many recent days, 0–366.')}
            {backupField('monthly', 'Monthly copies kept', 0, 120, 'Newest copy of each of this many recent months, 0–120.')}
          </div>
          <div className="form-actions"><button className="ab-btn" type="button" onClick={() => change(next => { next.backup = { intervalMinutes: 60, hourly: 24, daily: 30, monthly: 12 }; })}>Fill proposed values</button><button className="ab-btn" type="button" disabled={!draft.backup} onClick={() => change(next => { delete next.backup; })}>Clear to pending</button></div>
        </section>
        <section className="ab-panel settings-section" hidden={section !== 'Tax'} aria-labelledby="settings-tax">
          <h2 className="ab-panel-title" id="settings-tax">Registration and tax profiles</h2><p>No GST status or rate is assumed. Record accountant-approved evidence before live invoicing. Test profiles remain separate from approved billing.</p>
          <div className="form-grid">
            {choices('financial.status', 'Financial profile status', draft.financial.status, [['pending', 'Awaiting accountant'], ['test', 'Test profile'], ['approved', 'Accountant-approved profile']], value => change(next => { next.financial.status = value as RestaurantSettings['financial']['status']; }))}
            {choices('financial.registration', 'Registration status', draft.financial.registration, [['pending', 'Not confirmed'], ['registered', 'Registered'], ['unregistered', 'Unregistered']], value => change(next => { next.financial.registration = value as RestaurantSettings['financial']['registration']; }))}
            {input('financial.registrationNumber', 'Registration number', draft.financial.registrationNumber, value => change(next => { next.financial.registrationNumber = value; }), 40)}
            {choices('financial.priceBasis', 'Price basis', draft.financial.priceBasis, [['pending', 'Not confirmed'], ['inclusive', 'Tax-inclusive'], ['exclusive', 'Tax-exclusive']], value => change(next => { next.financial.priceBasis = value as RestaurantSettings['financial']['priceBasis']; }))}
            {choices('financial.rounding', 'Rounding rule', draft.financial.rounding, [['pending', 'Not confirmed'], ['nearest-paise', 'Nearest paise'], ['nearest-rupee', 'Nearest rupee']], value => change(next => { next.financial.rounding = value as RestaurantSettings['financial']['rounding']; }))}
            {choices('financial.roundingTie', 'Rounding ties', draft.financial.roundingTie, [['pending', 'Not confirmed'], ['half-up', 'Round halves up'], ['half-even', 'Round halves to the even value']], value => change(next => { next.financial.roundingTie = value as RestaurantSettings['financial']['roundingTie']; }))}
          </div>
          {draft.financial.profiles.map((profile, index) => <div className="settings-row" key={index}><div className="form-grid">
            {input(`financial.profiles.${index}.id`, 'Tax profile ID', profile.id, value => change(next => { next.financial.profiles[index].id = value ?? ''; }), 64)}
            {input(`financial.profiles.${index}.label`, 'Tax profile label', profile.label, value => change(next => { next.financial.profiles[index].label = value ?? ''; }), 80)}
          </div>{profile.components.map((component, componentIndex) => <div className="form-grid" key={componentIndex}>
            {input(`financial.profiles.${index}.components.${componentIndex}.label`, 'Tax component name', component.label, value => change(next => { next.financial.profiles[index].components[componentIndex].label = value ?? ''; }), 40)}
            {field(`financial.profiles.${index}.components.${componentIndex}.rateBps`, 'Tax rate (%)', props => <Numeric {...props} value={component.rateBps} scale onChange={value => change(next => { next.financial.profiles[index].components[componentIndex].rateBps = value ?? NaN; })} />, 'Explicit approved or TEST rate, 0–100%; at most two decimal places.')}
            <button className="ab-btn" type="button" aria-label={`Remove component ${componentIndex + 1} from profile ${index + 1}`} onClick={() => change(next => { next.financial.profiles[index].components.splice(componentIndex, 1); })}>Remove component</button>
          </div>)}<div className="form-actions"><button className="ab-btn" type="button" disabled={profile.components.length >= 4} onClick={() => change(next => { next.financial.profiles[index].components.push({ label: '', rateBps: NaN }); })}>Add tax component</button><button className="ab-btn" type="button" aria-label={`Remove tax profile ${index + 1}`} onClick={() => change(next => { next.financial.profiles.splice(index, 1); })}>Remove profile</button></div></div>)}
          <button className="ab-btn" type="button" disabled={draft.financial.profiles.length >= 30} onClick={() => change(next => { next.financial.profiles.push({ id: '', label: '', components: [] }); })}>Add tax profile</button>
          <h3 className="settings-subheading">Accountant approval evidence</h3><div className="form-grid">
            {input('financial.accountant', 'Approving accountant', draft.financial.accountant, value => change(next => { next.financial.accountant = value; }), 80)}
            {input('financial.approvalReference', 'Approval evidence reference', draft.financial.approvalReference, value => change(next => { next.financial.approvalReference = value; }), 160)}
            {field('financial.approvedOn', 'Approval date', props => <input {...props} className="ab-input" type="date" value={draft.financial.approvedOn ?? ''} onChange={event => change(next => { next.financial.approvedOn = blank(event.target.value); })} />, 'Record actual accountant approval. Do not enter credentials or private documents here.')}
          </div>
          <h3 className="settings-subheading">Invoice numbering</h3><p>Numbers read PREFIX/YEAR/NUMBER, for example TEST/2627/000001 for the year starting April 2026. Each financial year starts again at the first number. Changes never renumber issued invoices and never reuse a number. Leave them all blank to keep invoicing unavailable. Credit notes use their own series and start at 1 each year; without it, credit notes are unavailable.</p>
          <div className="form-grid">
            {field('invoicing.prefix', 'Invoice series prefix', props => <input {...props} className="ab-input" maxLength={4} value={draft.invoicing?.prefix ?? ''} onChange={event => invoicingChange('prefix', event.target.value.toUpperCase().trim())} />, '1–4 capital letters or digits. Use TEST for development invoices.')}
            {field('invoicing.firstNumber', 'First invoice number each year', props => <input {...props} className="ab-input" type="number" min="1" max="999999" step="1" value={draft.invoicing && Number.isFinite(draft.invoicing.firstNumber) ? draft.invoicing.firstNumber : ''} onChange={event => invoicingChange('firstNumber', event.target.value === '' ? NaN : Number(event.target.value))} />, '1–999999. A higher number moves the series forward; a lower one never reuses numbers.')}
            {choices('invoicing.yearStartMonth', 'Financial year starts in', draft.invoicing && Number.isFinite(draft.invoicing.yearStartMonth) ? String(draft.invoicing.yearStartMonth) : '', [['', 'Not confirmed'], ...months.map((name, index): [string, string] => [String(index + 1), name])], value => invoicingChange('yearStartMonth', value === '' ? NaN : Number(value)), 'Uses the India-time issue date. Confirm with the accountant.')}
            {field('invoicing.creditPrefix', 'Credit-note series prefix', props => <input {...props} className="ab-input" maxLength={4} value={draft.invoicing?.creditPrefix ?? ''} onChange={event => invoicingChange('creditPrefix', event.target.value.toUpperCase().trim())} />, 'Different from the invoice prefix. Confirm the credit-note process with the accountant.')}
          </div>
          <div className="form-actions"><button className="ab-btn" type="button" onClick={() => change(next => { next.invoicing = { prefix: 'TEST', firstNumber: 1, yearStartMonth: 4, creditPrefix: 'TCN' }; })}>Fill TEST proposal</button><button className="ab-btn" type="button" disabled={!draft.invoicing} onClick={() => change(next => { delete next.invoicing; })}>Clear to pending</button></div>
        </section>
      </fieldset>
      {section !== 'History' && <section className="ab-panel settings-save" aria-labelledby="settings-save-heading">
        <h2 className="ab-panel-title" id="settings-save-heading">Review and save a revision</h2><p>Earlier revisions remain available. Confirm this change with your owner password. Blank settings remain pending.</p>
        <fieldset className="settings-fields" disabled={disabled}><div className="form-grid">
          {field('effectiveAt', 'Effective date and time (IST)', props => <input {...props} className="ab-input" type="datetime-local" value={effective} onChange={event => { setEffective(event.target.value); setDirty(true); }} />, 'Leave blank to apply on save. Scheduled revisions must follow the latest effective time.')}
          {field('reason', 'Reason for change', props => <input {...props} className="ab-input" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} />, 'Required; retained in the audit record. Do not enter credentials.')}
          {field('password', 'Owner password to approve', props => <input {...props} className="ab-input" type="password" autoComplete="current-password" value={password} maxLength={128} onChange={event => setPassword(event.target.value)} />, 'Fresh confirmation for this revision; never stored in settings.')}
        </div></fieldset>
        <div className="form-actions"><button className="ab-btn ab-btn--primary" type="submit" disabled={busy || !connected}>{busy ? 'Saving…' : attempt ? 'Retry same save' : 'Save revision'}</button><button className="ab-btn" type="button" disabled={busy || !connected} onClick={() => { if ((!dirty && !attempt) || window.confirm('Reload saved settings and replace your unsaved changes? An unconfirmed save may already have committed.')) { setMessage(''); void load(); } }}>Reload saved settings</button></div>
        {!connected && <p>Saving is disabled until the local service reconnects.</p>}{attempt && <p>The submitted revision is held unchanged for a safe retry. Reload to review saved settings before making a new change.</p>}
      </section>}
    </form>
    {section === 'History' && <section className="ab-panel settings-section" aria-labelledby="settings-history"><h2 className="ab-panel-title" id="settings-history">Saved revision history</h2><p>Read-only snapshots preserve previous names, policies and financial profiles. Issued documents will keep their own revision references.</p>{historyLoading && <p role="status">Loading revision history…</p>}{!history.length && !historyLoading && <p>No settings revisions saved yet.</p>}
      <div className="settings-history">{history.map(saved => <article key={saved.id}><div><strong>Revision {saved.version} · {saved.settings.origin === 'test' ? 'Test' : 'Client values'}</strong><p>Effective {showTime(saved.effectiveAt)} · {saved.settings.identity.name ?? 'Identity pending'}</p><p>{saved.reason}</p></div><button className="ab-btn" type="button" onClick={() => setHistorical(saved)}>View revision {saved.version}</button></article>)}</div>
      {historyCursor && <button className="ab-btn" type="button" disabled={historyLoading} onClick={() => void loadHistory(historyCursor)}>Load earlier revisions</button>}
      {historical && <RevisionSummary revision={historical} close={() => setHistorical(null)} />}
    </section>}
  </section>;
}

function RevisionSummary({ revision, close }: { revision: SettingsRevision; close: () => void }) {
  const settings = revision.settings;
  return <section className="settings-snapshot" aria-label={`Revision ${revision.version} snapshot`}>
    <h3 className="ab-panel-title">Revision {revision.version} snapshot</h3>
    <dl className="settings-details"><dt>Restaurant</dt><dd>{settings.identity.name ?? 'Pending'}</dd><dt>Address</dt><dd>{settings.identity.address ?? 'Pending'}</dd><dt>Contact</dt><dd>{[settings.identity.phone, settings.identity.email].filter(Boolean).join(' · ') || 'Pending'}</dd><dt>Receipt / halal wording</dt><dd>{[settings.identity.receiptText, settings.identity.halalText].filter(Boolean).join(' · ') || 'Pending'}</dd><dt>Backup policy</dt><dd>{settings.backup ? `Every ${settings.backup.intervalMinutes} minutes; keep ${settings.backup.hourly} hourly, ${settings.backup.daily} daily and ${settings.backup.monthly} monthly copies` : 'Pending'}</dd><dt>Tables</dt><dd>{settings.tables.map(table => `${table.label}: ${table.capacity} seats (${table.active ? 'active' : 'archived'})`).join('; ') || 'Pending'}</dd><dt>Trading hours</dt><dd>{settings.hours.map(hour => `${weekdays[hour.day]} ${hour.closed ? 'Closed' : `${hour.open}–${hour.close}`}`).join('; ') || 'Pending'}</dd><dt>Printing</dt><dd>{settingLabel(settings.printing.mode)} · {settings.printing.counter ?? 'Counter pending'} · {settings.printing.kitchen ?? 'Kitchen pending'} · KOT {settings.printing.kotCopies}, bill {settings.printing.billCopies} copies</dd><dt>Business day</dt><dd>{settings.day.cutoffReminder ?? 'Cutoff pending'} · {settingLabel(settings.day.clearance)} · {settingLabel(settings.day.carryForward)} · date window {settings.day.openingDateWindowDays ?? 'pending'} days · float INR {formatHundredths(settings.day.openingFloatPaise) || 'pending'} · variance INR {formatHundredths(settings.day.varianceLimitPaise) || 'pending'} · cash movement approval above INR {formatHundredths(settings.day.cashMovementApprovalPaise ?? null) || 'pending'}</dd><dt>Permissions</dt><dd>Discount INR {formatHundredths(settings.limits.operatorDiscountPaise) || 'pending'} / {formatHundredths(settings.limits.operatorDiscountBps) || 'pending'}% · availability {settingLabel(settings.limits.availabilityWriter)} · day opening {settingLabel(settings.limits.businessDayOpener ?? 'pending')} · day closing {settingLabel(settings.limits.businessDayCloser ?? 'pending')} · sessions {settingLabel(settings.limits.tableSessionWriter ?? 'pending')} · release exceptions {settingLabel(settings.limits.tableReleaseException ?? 'pending')} · order changes {settingLabel(settings.limits.orderWriter ?? 'pending')} · unsent cancellation {settingLabel(settings.limits.unsentCancellationApproval ?? 'pending')} · UPI verification {settingLabel(settings.limits.upiVerifier ?? 'pending')} · maximum line quantity {settings.orders?.maxLineQuantity ?? 'pending (development 99)'} · cancellation {settingLabel(settings.limits.sentCancellationApproval)} · refund {settingLabel(settings.limits.refundApproval)}</dd><dt>Billing</dt><dd>{settingLabel(settings.financial.status)} · {settingLabel(settings.financial.registration)} · {settings.financial.registrationNumber ?? 'Registration pending'} · {settingLabel(settings.financial.priceBasis)} · {settingLabel(settings.financial.rounding)} · {settingLabel(settings.financial.roundingTie)}</dd><dt>Invoice numbering</dt><dd>{settings.invoicing ? `${settings.invoicing.prefix} series from ${settings.invoicing.firstNumber} · year starts in ${months[settings.invoicing.yearStartMonth - 1]} · credit notes ${settings.invoicing.creditPrefix ? `${settings.invoicing.creditPrefix} series` : 'pending'}` : 'Pending · invoices cannot be issued'}</dd><dt>Tax profiles</dt><dd>{settings.financial.profiles.map(profile => `${profile.label}: ${profile.components.map(component => `${component.label} ${formatHundredths(component.rateBps)}%`).join(', ')}`).join('; ') || 'None configured'}</dd><dt>Approval evidence</dt><dd>{[settings.financial.accountant, settings.financial.approvalReference, settings.financial.approvedOn].filter(Boolean).join(' · ') || 'Pending'}</dd><dt>Change</dt><dd>{revision.reason} · saved {showTime(revision.createdAt)}</dd></dl>
    <button className="ab-btn" type="button" onClick={close}>Close snapshot</button>
  </section>;
}

function settingLabel(value: string) {
  const labels: Record<string, string> = { pending: 'Pending', simulated: 'Simulated test output', 'device-pending-verification': 'Equipment verification pending', 'staff-confirmed': 'Explicit staff clearance', 'departure-confirmed': 'Explicit departure confirmation', disabled: 'Disabled', none: 'Reason and staff confirmation', block: 'Block close', 'approved-exceptions': 'Approved exceptions required', owner: 'Owner', operator: 'Owner and operators', test: 'Test profile', approved: 'Accountant-approved', registered: 'Registered', unregistered: 'Unregistered', inclusive: 'Tax-inclusive', exclusive: 'Tax-exclusive', 'nearest-paise': 'Nearest paise', 'nearest-rupee': 'Nearest rupee', 'half-up': 'Halves up', 'half-even': 'Halves to even' };
  return labels[value] ?? value;
}
