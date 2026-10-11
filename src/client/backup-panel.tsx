import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import type { BackupRun, BackupView } from '../shared/backup-contracts';
import { api, ApiError } from './api';

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
function age(iso: string, now: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'Less than a minute old';
  if (minutes < 60) return `${minutes} min old`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min old` : `${Math.floor(minutes / 1440)} days old`;
}
const triggers = { manual: 'Manual', scheduled: 'Scheduled', close: 'Day close' };
const localLabels: Record<BackupRun['local']['state'], string> = { requested: 'Waiting', running: 'In progress', verified: 'Verified', failed: 'Failed', pruned: 'Removed by retention', missing: 'Missing' };
const externalLabels: Record<BackupRun['external']['state'], string> = { 'not-configured': 'Not configured', 'not-applicable': 'Not applicable', pending: 'Pending', verified: 'Verified', failed: 'Failed', pruned: 'Removed by retention' };
const tone = (state: string) => state === 'verified' ? 'success' : ['failed', 'missing'].includes(state) ? 'danger' : state === 'pending' ? 'warning' : undefined;
// One original request per staff account survives a lock in this tab; a repeat returns the same backup.
const pending = new Map<string, string>();

export function BackupPanel({ session, connected, onSessionChanged }: { session: SessionView; connected: boolean; onSessionChanged: () => void }) {
  const [view, setView] = useState<BackupView | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [attempt, setAttempt] = useState<string | null>(pending.get(session.staff.id) ?? null);
  const root = useRef<HTMLElement>(null), alert = useRef<HTMLDivElement>(null), latch = useRef(false);
  function report(caught: unknown) {
    if (caught instanceof ApiError && ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED')) onSessionChanged();
    setError(caught instanceof ApiError ? caught.message : 'The local service could not confirm this action. Reconnect and review.');
    requestAnimationFrame(() => alert.current?.focus());
  }
  async function load(quiet = false, before?: number) {
    if (!quiet) setLoading(true);
    try { const next = await api.backups(before); setView(old => before && old ? { ...next, runs: [...old.runs, ...next.runs] } : next); if (!quiet) setError(''); }
    catch (caught) { if (!quiet) report(caught); }
    finally { if (!quiet) setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    // Status changes when the service finishes a scheduled copy; refresh only while this panel is on screen.
    const timer = setInterval(() => { if (connected && !latch.current && root.current?.offsetParent) void load(true); }, 5000);
    return () => clearInterval(timer);
  }, [connected]);
  async function create(key: string) {
    if (latch.current || !connected) return;
    latch.current = true; setBusy(true); setError(''); setNotice(''); pending.set(session.staff.id, key);
    try {
      const run = await api.backupCreate(session.csrfToken, key);
      pending.delete(session.staff.id); setAttempt(null);
      if (run.local.state === 'verified') setNotice(`Backup ${run.reference} verified.`); else setError(`Backup ${run.reference} was not completed: ${run.local.detail}`);
      await load(true);
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status >= 500 || attempt === key) { setAttempt(key); setError('Backup request not confirmed. The original request is held; retry it unchanged and it will not create a second backup.'); if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged(); requestAnimationFrame(() => alert.current?.focus()); }
      else { pending.delete(session.staff.id); report(caught); }
    } finally { latch.current = false; setBusy(false); }
  }
  if (loading && !view) return <div className="ab-panel" role="status">Loading backup status…</div>;
  if (!view) return <div className="ab-panel"><div role="alert">{error}</div><button className="ab-btn" type="button" onClick={() => void load()}>Retry backup status</button></div>;
  const { status, policy } = view, waiting = `${status.pendingExternal} ${status.pendingExternal === 1 ? 'copy' : 'copies'} waiting`;
  const separate = status.destination === 'not-configured' ? { label: 'Not configured', tone: 'warning', detail: 'No separate destination is set up on this computer. A copy kept only here would be lost with it.' }
    : status.destination === 'disconnected' ? { label: 'Disconnected', tone: 'danger', detail: `${waiting}. Reconnect the destination; copies are sent and verified automatically.` }
    : status.destination === 'unknown' ? { label: 'Checking', tone: undefined, detail: 'The destination has not been checked yet.' }
    : status.pendingExternal ? { label: 'Copying', tone: 'warning', detail: `${waiting}.` }
    : !status.externalCopyAt ? { label: 'No copy yet', tone: 'warning', detail: 'The destination is connected. A copy is sent after the next verified backup.' }
    : status.separateVolume === true ? { label: 'Verified', tone: 'success', detail: 'Copied and checked against the recorded checksum.' }
    : { label: 'Same drive', tone: 'warning', detail: 'Verified, but the destination is on the same drive as the data. Suitable for testing only.' };
  const local = status.lastFailure ? { label: 'Latest backup failed', tone: 'danger' } : status.overdue ? { label: 'Overdue', tone: 'danger' } : status.running ? { label: 'In progress', tone: undefined } : status.localCopyAt ? { label: 'Verified', tone: 'success' } : { label: 'No copy yet', tone: 'warning' };
  return <section className="backup-panel" aria-label="Backup and recovery" aria-busy={busy} ref={root}>
    <div className="section-heading"><h2 className="ab-panel-title">Backup and recovery</h2><button className="ab-btn" type="button" disabled={busy || loading || !connected} onClick={() => { setNotice(''); void load(); }}>Reload backups</button></div>
    <p>Verified copies of the restaurant data. Each copy is checked for integrity before it is counted.</p>
    {!connected && <div className="ab-banner" role="status">Disconnected. Backup status may be outdated and a new backup cannot be confirmed.</div>}
    {error && <div className="ab-banner staff-error" role="alert" ref={alert} tabIndex={-1}>{error}</div>}
    {notice && <div className="result-banner" role="status">{notice}</div>}
    {attempt && <div className="ab-banner"><strong>Unconfirmed backup request · original request held</strong><div className="form-actions"><button className="ab-btn ab-btn--primary" type="button" disabled={busy || !connected} onClick={() => void create(attempt)}>Retry same backup request</button></div></div>}
    {view.restore && <div className="ab-banner" role="status"><strong>Restored installation</strong><span>Restored {when(view.restore.restoredAt)} from the backup taken {when(view.restore.backupCreatedAt)}. Work recorded after that time is not included; reconcile it from paper tickets and payment evidence. Unfinished print requests were not sent again.</span></div>}
    {status.lastFailure && <div className="ab-banner staff-error" role="alert"><strong>Latest backup failed · {when(status.lastFailure.at)}</strong><span>{status.lastFailure.detail} The last usable copy is shown below.</span></div>}
    <div className="backup-status">
      <article className="ab-panel" aria-label="Local copy"><div className="card-top"><h3 className="ab-panel-title">Local copy</h3><span className="ab-badge" data-tone={local.tone}>{local.label}</span></div>
        <p className="backup-time">{status.localCopyAt ? when(status.localCopyAt) : 'No verified copy yet'}</p>
        <p>{status.localCopyAt ? `${age(status.localCopyAt, view.serverTime)} · on this computer` : 'The first backup runs shortly after the service starts.'}</p></article>
      <article className="ab-panel" aria-label="Separate copy"><div className="card-top"><h3 className="ab-panel-title">Separate copy</h3><span className="ab-badge" data-tone={separate.tone}>{separate.label}</span></div>
        <p className="backup-time">{status.externalCopyAt ? when(status.externalCopyAt) : 'No separate copy yet'}</p>
        <p>{status.externalCopyAt ? `${age(status.externalCopyAt, view.serverTime)} · ` : ''}{separate.detail}</p></article>
    </div>
    <div className="ab-panel backup-policy"><h3 className="ab-panel-title">Schedule and retention</h3>
      <p>Every {policy.intervalMinutes} minutes while the service runs, and on request. Keeps the newest copy from each of the last {policy.hourly} hours, {policy.daily} days and {policy.monthly} months.</p>
      <p>{policy.source === 'settings' ? 'Owner policy saved in Settings.' : 'Development proposal · not yet confirmed by the owner. Set the policy below.'}</p>
      <div className="form-actions"><button className="ab-btn" type="button" disabled={busy || !connected || !view.canCreate || !!attempt} onClick={() => void create(crypto.randomUUID())}>{busy ? 'Creating verified backup…' : 'Back up now'}</button></div>
      <p className="ab-hint">Restoring is a maintenance procedure on the RMS computer and never overwrites existing data. A CSV export is not a backup.</p>
    </div>
    <h3 className="ab-panel-title" id="backup-history">Backup history</h3>
    {!view.runs.length && <p>No backups recorded yet.</p>}
    <div className="backup-history" role="list" aria-labelledby="backup-history">{view.runs.map(run => <article className="ab-panel" role="listitem" key={run.id} aria-label={run.reference}>
      <div><strong>{run.reference}</strong><p>{triggers[run.trigger]} · {when(run.requestedAt)}{run.requestedBy ? ` · ${run.requestedBy}` : ''}{run.local.sizeBytes ? ` · ${(run.local.sizeBytes / 1024 / 1024).toFixed(1)} MB` : ''}</p></div>
      <div><span className="ab-badge" data-tone={tone(run.local.state)}>Local · {localLabels[run.local.state]}</span><p>{run.local.detail}</p></div>
      <div><span className="ab-badge" data-tone={tone(run.external.state)}>Separate · {externalLabels[run.external.state]}</span><p>{run.external.detail}</p></div>
    </article>)}</div>
    {view.beforeOrdinal && <button className="ab-btn" type="button" disabled={busy || loading} onClick={() => void load(false, view.beforeOrdinal!)}>Earlier backups</button>}
  </section>;
}
