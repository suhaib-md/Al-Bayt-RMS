import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../shared/auth-contracts';
import { tableStateLabels, type TableGridView, type TableState, type TableTile } from '../shared/table-contracts';
import { api, ApiError } from './api';
import { SessionActions, WorkReview } from './session-actions';
import type { SessionDetail } from '../shared/session-contracts';

const showTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
const tone = (state: TableState) => state === 'free' ? 'success' : ['bill-requested', 'awaiting-settlement'].includes(state) ? 'warning' : undefined;
const tileName = (table: TableTile) => [table.label, tableStateLabels[table.state], `${table.capacity} seats`, table.zone, table.session ? `${table.session.guests} guests, ${table.session.elapsedMinutes === null ? 'Check server time' : `${table.session.elapsedMinutes} min`}` : null, !table.active ? 'Archived, assignment needs review' : null].filter(Boolean).join(', ');
export function TablesScreen({ session, connected, visible, onSessionChanged, onConfigure }: { session: SessionView; connected: boolean; visible: boolean; onSessionChanged: () => void; onConfigure: () => void }) {
  const [view, setView] = useState<TableGridView | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [zone, setZone] = useState('all'); const [filter, setFilter] = useState('all'); const [selectedId, setSelectedId] = useState<string | null>(null);
  const generation = useRef(0);
  const [activity, setActivity] = useState({ busy: false, editing: false }); const [changed, setChanged] = useState(false); const [message, setMessage] = useState('');
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.sessionHistory>> | null>(null); const [historical, setHistorical] = useState<SessionDetail & { beforeVersion: number | null } | null>(null);
  async function load() {
    const current = ++generation.current; setLoading(true); setError('');
    try { const next = await api.tableGrid(); if (current === generation.current) { setView(next); setChanged(false); } }
    catch (caught) { if (current !== generation.current) return; if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged(); else setError(caught instanceof ApiError ? caught.message : 'The local service could not verify table status.'); }
    finally { if (current === generation.current) setLoading(false); }
  }
  useEffect(() => { void load(); return () => { generation.current++; }; }, []);
  useEffect(() => { if (!visible || !connected || activity.editing) return; const timer = window.setInterval(() => { void load(); }, 15_000); return () => window.clearInterval(timer); }, [visible, connected, activity.editing]);
  useEffect(() => { const hint = () => { if (activity.editing) setChanged(true); else if (visible && connected) void load(); }; window.addEventListener('rms:tables-changed', hint); return () => window.removeEventListener('rms:tables-changed', hint); }, [activity.editing, visible, connected]);
  useEffect(() => { if (!connected && activity.editing) setChanged(true); }, [connected, activity.editing]);
  async function showHistory(before?: number) { try { const next = await api.sessionHistory(before); setHistory(previous => before && previous ? { ...next, entries: [...previous.entries, ...next.entries] } : next); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Session history could not be loaded.'); } }
  async function showRecord(id: string, before?: number) { try { const next = await api.sessionDetail(id, before); setHistorical(previous => before && previous ? { ...next, revisions: [...previous.revisions, ...next.revisions] } : next); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Session detail could not be loaded.'); } }
  const tables = view?.tables.filter(table => (zone === 'all' || (zone === 'none' ? table.zone === null : table.zone === zone.slice(5))) && (filter === 'all' || table.state === filter)) ?? [];
  const selected = view?.tables.find(table => table.id === selectedId);
  const zones = [...new Set(view?.tables.flatMap(table => table.zone === null ? [] : [table.zone]) ?? [])];
  return <section className="tables-screen" aria-labelledby="table-grid-heading" aria-busy={loading}>
    <div className="section-heading"><h2 className="ab-panel-title" id="table-grid-heading">Table grid</h2><div className="form-actions">{session.capabilities.includes('settings.manage') && <button type="button" className="ab-btn" onClick={onConfigure}>Edit tables in Settings</button>}<button type="button" className="ab-btn" disabled={activity.busy || !connected} onClick={() => { void showHistory(); }}>Session history</button><button type="button" className="ab-btn" disabled={loading || activity.busy || !connected} onClick={() => { void load(); }}>Reload tables</button></div></div>
    {loading && <p role="status">Loading table grid…</p>}
    {!connected && <p className="ab-banner">Disconnected. The displayed grid is the last loaded view; reconnect and reload to verify tables.</p>}
    {error && <div className="ab-banner staff-error" role="alert">{error} {view ? 'The displayed grid may be stale.' : 'No table status has been confirmed.'}</div>}
    {message && <p role="status">{message}</p>}
    {view && <>
      <div className="table-grid-summary"><p>{view.tables.length} tables · Current settings revision {view.effectiveSettingsVersion || 'not configured'}{view.settingsVersion !== view.effectiveSettingsVersion ? ` · Revision ${view.settingsVersion} scheduled` : ''}</p><span className="ab-badge">{view.origin === 'test' ? 'TEST TABLES' : view.origin === 'unconfigured' ? 'Not configured' : 'Configured tables'}</span></div>
      <p>Trading date: {view.tradingDate ?? 'No open day'} · Last loaded {showTime(view.serverTime)}</p>
      {view.evidence === 'simulated' && <p className="ab-banner"><strong>SIMULATED STATUS PREVIEW</strong> · Synthetic session states for review only.</p>}
      {!view.sessionWorkflowEnabled && <p className="ab-banner">Table seating is not enabled yet. Select a table to review its saved details.</p>}
      <div className="form-grid">
        <div className="ab-field"><label htmlFor="table-zone">Table zone</label><select id="table-zone" className="ab-input" value={zone} onChange={event => { setZone(event.target.value); setSelectedId(null); }}><option value="all">All zones</option><option value="none">No zone assigned</option>{zones.map(value => <option key={value} value={`zone:${value}`}>{value}</option>)}</select></div>
        <div className="ab-field"><label htmlFor="table-status-filter">Table state</label><select id="table-status-filter" className="ab-input" value={filter} onChange={event => { setFilter(event.target.value); setSelectedId(null); }}><option value="all">All states</option>{Object.entries(tableStateLabels).map(([state, label]) => <option key={state} value={state}>{label}</option>)}</select></div>
      </div>
      {!view.tables.length ? <div className="ab-panel empty-panel"><h3 className="ab-panel-title">{view.archivedCount ? 'All configured tables are archived.' : 'No tables configured.'}</h3><p>{session.capabilities.includes('settings.manage') ? 'Add the agreed labels, seats and zones in Settings, then save an approved revision.' : 'Ask the owner to configure tables.'}</p></div> : !tables.length ? <div className="ab-panel empty-panel"><p>No tables match these filters.</p><button className="ab-btn" type="button" onClick={() => { setZone('all'); setFilter('all'); }}>Clear table filters</button></div> : <div className="table-grid" aria-label="Configured tables">{tables.map(table => <button className="table-tile" type="button" id={`table-${table.id}`} key={table.id} aria-label={tileName(table)} aria-pressed={selectedId === table.id} data-state={table.state} onClick={() => setSelectedId(table.id)}>
        <strong>{table.label}</strong><span className="ab-badge" data-tone={tone(table.state)}>{tableStateLabels[table.state]}</span><span>{table.capacity} seats{table.zone ? ` · ${table.zone}` : ''}</span>
        {table.session && <span>{table.session.guests} guests · {table.session.elapsedMinutes === null ? 'Check server time' : `${table.session.elapsedMinutes} min`}</span>}
        {!table.active && <span className="table-warning">Archived · assignment needs review</span>}
      </button>)}</div>}
      {selected && <section className="ab-panel table-detail" aria-labelledby="table-detail-heading"><div className="section-heading"><h3 className="ab-panel-title" id="table-detail-heading">{selected.label} details</h3><button type="button" className="ab-btn" onClick={() => { setSelectedId(null); document.getElementById(`table-${selected.id}`)?.focus(); }}>Close table details</button></div><dl className="settings-details"><dt>State</dt><dd>{tableStateLabels[selected.state]}</dd><dt>Seats</dt><dd>{selected.capacity}</dd><dt>Zone</dt><dd>{selected.zone ?? 'Not assigned'}</dd>{selected.session && <><dt>Party</dt><dd>{selected.session.guests} guests</dd><dt>Started</dt><dd>{showTime(selected.session.openedAt)}</dd></>}</dl>
        <SessionActions key={selected.id} table={selected} view={view} session={session} connected={connected && !loading && !error} changed={changed} onActivity={setActivity} onSessionChanged={onSessionChanged} onCheckSaved={() => { setActivity({ busy: false, editing: false }); void load(); }} onSaved={result => { setActivity({ busy: false, editing: false }); setSelectedId(result.tableIds[0] ?? null); setMessage(`Session ${result.status === 'closed' ? 'released' : 'saved'} · revision ${result.sessionVersion}.`); void load(); }} />
      </section>}
      {!!selectedId && !selected && <p role="status">The selected table is no longer in the current grid. Review the latest table settings.</p>}
      {view.archivedCount > 0 && <p>{view.archivedCount} archived table definitions retained in settings history.</p>}
    </>}
    {history && <section className="ab-panel session-history" aria-labelledby="session-history-heading"><h2 className="ab-panel-title" id="session-history-heading">Session history</h2>{!history.entries.length && <p>No session changes recorded.</p>}{history.entries.map(entry => <div key={entry.seq}><span>{entry.action} · {showTime(entry.at)}</span><button type="button" className="ab-btn" onClick={() => { void showRecord(entry.sessionId); }}>View session {entry.seq}</button></div>)}{history.beforeSeq && <button className="ab-btn" onClick={() => { void showHistory(history.beforeSeq!); }}>Earlier session events</button>}</section>}
    {historical && <section className="ab-panel session-history" aria-label="Recorded session details"><h2 className="ab-panel-title">Recorded session · {historical.session.status}</h2><p>Opened by {historical.session.openedByName} · {showTime(historical.session.openedAt)} · Assigned to {historical.session.staffName}</p><WorkReview work={historical.work} />{historical.revisions.map(revision => <div key={revision.version}><strong>Revision {revision.version} · {revision.snapshot.status}</strong><p>{revision.snapshot.tables.map(t => t.label).join(', ')} · {revision.snapshot.guests} guests · {revision.reason} · {showTime(revision.at)} · {revision.actor}</p></div>)}{historical.beforeVersion && <button className="ab-btn" onClick={() => { void showRecord(historical.session.id, historical.beforeVersion!); }}>Earlier session revisions</button>}</section>}
  </section>;
}
