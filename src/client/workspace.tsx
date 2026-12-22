import { type FormEvent, useEffect, useRef, useState, lazy, Suspense } from 'react';
import type { SessionView, StaffRole, StaffSummary } from '../shared/auth-contracts';
import type { SystemHealth } from '../shared/contracts';
import { api, ApiError } from './api';
import { ConnectionSummary } from './auth-screens';
import type { SystemHealthState } from './use-system-health';
import { CatalogueScreen } from './catalogue-screen';
import { BusinessDayScreen } from './business-day-screen';
import { TablesScreen } from './tables-screen';
const PosScreen = lazy(() => import('./pos-screen').then(module => ({ default: module.PosScreen })));
const KitchenScreen=lazy(()=>import('./kitchen-screen').then(module=>({default:module.KitchenScreen})));
const SettingsScreen = lazy(() => import('./settings-screen').then(module => ({ default: module.SettingsScreen })));
const BillsScreen = lazy(() => import('./bills-screen').then(module => ({ default: module.BillsScreen })));

export type WorkspacePage = 'overview' | 'staff' | 'settings' | 'configuration' | 'catalogue' | 'tables' | 'pos' | 'kitchen' | 'bills';

const healthLabels = { healthy: 'Healthy', unavailable: 'Unavailable', unknown: 'Unknown', 'not-configured': 'Not configured' };
const setupNotes = [
  ['Equipment', 'Windows 11 is selected for development. The laptop, printers and private network still need owner and supplier verification.'],
  ['Tables', 'The table plan will use adjustable labels and capacities; final restaurant values remain unconfigured.'],
  ['Payments', 'Cash and manually verified UPI are selected for the baseline. Operational details remain a handover item.'],
  ['Tax and billing', 'TEST invoices can be issued and reprinted. Registration, tax profiles, invoice series and wording await owner and accountant review.'],
  ['Operating policies', 'Staff approval limits, day closing and table clearance remain configurable and unapproved.'],
  ['Backup and recovery', 'Verified local backups run automatically. The separate destination, retention, owner recovery identity and drill responsibilities await confirmation.'],
  ['Menu and privacy', 'Catalogue, customer-data needs and retention await client review.'],
  ['Scope and support', 'Baseline scope is selected. Optional modules are excluded; commercial terms remain separate.'],
];
const plannedSections = ['POS', 'Tables', 'Kitchen', 'Bills', 'Reports'];

function displayError(error: unknown) {
  return error instanceof ApiError ? error.message : 'The local service could not complete this action.';
}

function roleLabel(role: StaffRole) {
  if (role === 'owner') return 'Owner';
  if (role === 'kitchen') return 'Kitchen';
  return 'Operator';
}

interface WorkspaceProps {
  session: SessionView;
  system: SystemHealthState;
  page: WorkspacePage;
  setPage: (page: WorkspacePage) => void;
  onLocked: () => void;
  onSignedOut: () => void;
  onSessionChanged: () => void;
}

export function Workspace({ session, system, page, setPage, onLocked, onSignedOut, onSessionChanged }: WorkspaceProps) {
  const [menu, setMenu] = useState(false);
  const [businessDate, setBusinessDate] = useState<string | null>(null);
  const [pending, setPending] = useState<'lock' | 'logout' | null>(null);
  const [actionError, setActionError] = useState('');
  const [settingsVisited, setSettingsVisited] = useState(page === 'configuration');
  const [catalogueVisited, setCatalogueVisited] = useState(page === 'catalogue');
  const [tablesVisited, setTablesVisited] = useState(page === 'tables');
  const [posVisited, setPosVisited] = useState(page === 'pos');
  const [kitchenVisited,setKitchenVisited]=useState(page==='kitchen');
  const [kitchenActivity,setKitchenActivity]=useState({dirty:false,busy:false});
  const [posActivity, setPosActivity] = useState({ dirty: false, busy: false });
  const [billsVisited, setBillsVisited] = useState(page === 'bills');
  const [billsActivity, setBillsActivity] = useState({ dirty: false, busy: false });
  const canBill = session.capabilities.includes('billing.manage');
  const [backupRequest, setBackupRequest] = useState(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canManageStaff = session.capabilities.includes('staff.manage');
  const canManageSettings = session.capabilities.includes('settings.manage');

  useEffect(() => {
    if (menu) navigation.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [menu]);
  useEffect(() => {
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => heading.current?.focus());
  }, []);
  useEffect(() => {
    if (!canManageStaff && page === 'staff') setPage('overview');
    if (!canManageSettings && page === 'configuration') setPage('overview');
    if (!session.capabilities.includes('tables.view') && page === 'tables') setPage('overview');
    if (!session.capabilities.includes('orders.manage') && page === 'pos') setPage('overview');
    if (!canBill && page === 'bills') setPage('overview');
  }, [canManageStaff, canManageSettings, canBill, session.capabilities, page, setPage]);

  function navigate(next: WorkspacePage) {
    if(page==='kitchen' && next!=='kitchen' && kitchenActivity.busy) return;
    if(page==='kitchen' && next!=='kitchen' && kitchenActivity.dirty && !window.confirm('Discard this unsaved kitchen review and switch sections? Saved documents remain available.')) return;
    if(next==='kitchen') setKitchenVisited(true);
    if (page === 'bills' && next !== 'bills' && billsActivity.dirty && !billsActivity.busy && !window.confirm('Discard the unsaved duplicate request and switch sections?')) return;
    if (next === 'bills') setBillsVisited(true);
    if (page === 'pos' && next !== 'pos' && posActivity.busy) return;
    if (page === 'pos' && next !== 'pos' && posActivity.dirty && !window.confirm('Keep the unsaved order draft and switch sections? It still needs saving when you return.')) return;
    if (next === 'configuration') setSettingsVisited(true);
    if (next === 'catalogue') setCatalogueVisited(true);
    if (next === 'tables') setTablesVisited(true);
    if (next === 'pos') setPosVisited(true);
    setPage(next);
    setMenu(false);
    window.requestAnimationFrame(() => heading.current?.focus());
  }

  async function lock() {
    if (billsActivity.busy && !window.confirm('Lock with an unconfirmed duplicate request? Its original request is kept for this staff account in this tab.')) return;
    if(kitchenActivity.busy && !window.confirm('Lock with an unconfirmed kitchen action? Its original request is kept for this staff account in this tab.'))return;
    if(!kitchenActivity.busy && kitchenActivity.dirty && !window.confirm('Lock and discard the unsaved kitchen review? Saved documents remain available.'))return;
    if (posActivity.busy && !window.confirm('Lock while the order save may be unconfirmed? Its original request is kept for this staff account in this tab. Check or retry it after unlocking.')) return;
    if (!posActivity.busy && posActivity.dirty && !window.confirm('Lock now and discard unsaved order edits? Saved orders remain available after unlocking.')) return;
    setPending('lock');
    setActionError('');
    try {
      await api.lock(session.csrfToken);
      onLocked();
    } catch (caught) {
      if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
      else if (caught instanceof ApiError && caught.code === 'CSRF_REJECTED') {
        onSessionChanged();
        setActionError('The session security check was refreshed. Retry the lock action.');
      }
      else setActionError(displayError(caught));
    } finally {
      setPending(null);
    }
  }

  async function signOut() {
    if (billsActivity.busy) { setActionError('Confirm or retry the pending duplicate request before switching staff.'); return; }
    if(kitchenActivity.busy){setActionError('Confirm or retry the pending kitchen action before switching staff.');return;}
    if(kitchenActivity.dirty && !window.confirm('Switch staff and discard the unsaved kitchen review?'))return;
    if (posActivity.busy) { setActionError('Confirm the pending order save or retry its original request before switching staff.'); return; }
    if (posActivity.dirty && !window.confirm('Switch staff and discard unsaved order edits? Saved orders remain available.')) return;
    setPending('logout');
    setActionError('');
    try {
      await api.logout(session.csrfToken);
      onSignedOut();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onSignedOut();
      else if (caught instanceof ApiError && caught.code === 'CSRF_REJECTED') {
        onSessionChanged();
        setActionError('The session security check was refreshed. Retry switching staff.');
      }
      else setActionError(displayError(caught));
    } finally {
      setPending(null);
    }
  }

  const pageTitle = page === 'bills' ? 'Issued bills.' : page==='kitchen'?'Kitchen documents.':page === 'pos' ? 'Order desk.' : page === 'tables' ? 'Dining room.' : page === 'catalogue' ? 'Menu catalogue.' : page === 'overview' ? 'Preparing for first service.' : page === 'staff' ? 'Staff access.' : page === 'configuration' ? 'Restaurant settings.' : 'Your opening checklist.';
  const breadcrumb = page === 'bills' ? 'Bills' : page==='kitchen'?'Kitchen':page === 'pos' ? 'POS' : page === 'tables' ? 'Tables' : page === 'catalogue' ? 'Menu' : page === 'overview' ? 'Overview' : page === 'staff' ? 'Staff access' : page === 'configuration' ? 'Settings' : 'Setup notes';
  return <div className="ab-rms app-shell" data-page={page} onKeyDown={event => {
    if (event.key === 'Escape' && menu) {
      setMenu(false);
      menuButton.current?.focus();
    }
  }}>
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <aside className="sidebar" data-open={menu}>
      <div className="brand">AL BAYT<small>RESTAURANT MANAGEMENT</small></div>
      <p className="sidebar-label">WORKSPACE</p>
      <nav ref={navigation} id="workspace-nav" aria-label="Main navigation">
        <button type="button" aria-current={page === 'overview' ? 'page' : undefined} onClick={() => navigate('overview')}>Overview</button>
        {plannedSections.map(name => name==='Kitchen'?<button type="button" key={name} disabled={!session.capabilities.some(c=>['orders.manage','kitchen.manage'].includes(c))} aria-current={page==='kitchen'?'page':undefined} onClick={()=>navigate('kitchen')}>Kitchen</button>:name === 'POS' ? <button type="button" key={name} disabled={!session.capabilities.includes('orders.manage')} aria-current={page === 'pos' ? 'page' : undefined} onClick={() => navigate('pos')}>POS{!session.capabilities.includes('orders.manage') && <small>Restricted</small>}</button> : name === 'Tables' ? <button type="button" key={name} disabled={!session.capabilities.includes('tables.view')} aria-current={page === 'tables' ? 'page' : undefined} onClick={() => navigate('tables')}>Tables{!session.capabilities.includes('tables.view') && <small>Restricted</small>}</button> : name === 'Bills' ? <button type="button" key={name} disabled={!canBill} aria-current={page === 'bills' ? 'page' : undefined} onClick={() => navigate('bills')}>Bills{!canBill && <small>Restricted</small>}</button> : <button type="button" key={name} disabled>{name}<small>Not enabled</small></button>)}
        <button type="button" disabled={session.staff.role === 'kitchen'} aria-label="Menu catalogue" aria-current={page === 'catalogue' ? 'page' : undefined} onClick={() => navigate('catalogue')}>Menu<small>{session.staff.role === 'kitchen' ? 'Restricted' : 'Catalogue'}</small></button>
        {canManageStaff && <button type="button" aria-current={page === 'staff' ? 'page' : undefined} onClick={() => navigate('staff')}>Staff access</button>}
        {canManageSettings && <button type="button" aria-current={page === 'configuration' ? 'page' : undefined} onClick={() => navigate('configuration')}>Settings</button>}
        <button type="button" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>Setup notes</button>
      </nav>
      <p className="sidebar-note">INR · Asia/Kolkata<br />English interface and printing</p>
    </aside>
    <main id="workspace" tabIndex={-1}>
      <header className="topbar">
        <div className="topbar-leading">
          <button type="button" ref={menuButton} className="ab-btn menu-toggle" aria-expanded={menu} aria-controls="workspace-nav" onClick={() => setMenu(!menu)}>Menu</button>
          <span>Al Bayt / {breadcrumb}</span>
          {session.capabilities.includes('business-day.view') && <span className="ab-badge">{businessDate ? `Day ${businessDate}` : 'Day not confirmed'}</span>}
        </div>
        <ConnectionSummary system={system} />
        <div className="staff-session" aria-label="Current staff session">
          <span><strong>{session.staff.displayName}</strong><small>{roleLabel(session.staff.role)} · {session.staff.loginId}</small></span>
          <button className="ab-btn" type="button" onClick={() => void lock()} disabled={pending !== null}>{pending === 'lock' ? 'Locking…' : 'Lock'}</button>
          <button className="ab-btn" type="button" onClick={() => void signOut()} disabled={pending !== null}>{pending === 'logout' ? 'Switching…' : 'Switch staff'}</button>
        </div>
      </header>
      {actionError && <div className="workspace-alert ab-banner" role="alert">{actionError}</div>}
      <div className="content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">RESTAURANT WORKSPACE</p>
            <h1 ref={heading} tabIndex={-1} className="ab-page-title">{pageTitle}</h1>
            <p className="subtitle">{page === 'bills' ? 'Search issued invoices, take and check payments, correct with credit notes and refunds, and print marked duplicates.' : page==='kitchen'?'Review saved tickets, amendments and printer delivery.':page === 'pos' ? 'Review items, save durable orders and keep dispatch separate.' : page === 'tables' ? 'Saved table labels, seats, zones and current status.' : page === 'catalogue' ? 'Current portions, explicit extras and local availability.' : page === 'overview' ? 'A clear view of setup and local service availability.' : page === 'staff' ? 'Individual accounts, explicit status and controlled session actions.' : page === 'configuration' ? 'Review confirmed values, pending decisions and saved revisions.' : 'Recorded planning choices. Final client configuration is still pending.'}</p>
          </div>
          <span className="ab-badge">{system.health?.environment === 'training' ? 'TEST / TRAINING' : system.health?.environment ?? 'Connecting'}</span>
        </div>
        <div className="ab-banner notice notice-banner">
          <strong>{page === 'pos' ? 'TEST order entry' : page === 'bills' ? 'TEST invoices' : 'Pre-opening setup · not ready for trading'}</strong>
          <span>{page === 'pos' ? 'TEST dispatch, billing, payment records and print simulation only. No real money is handled.' : page === 'bills' ? 'Invoices here use TEST tax settings and numbering. They are not for trading. Payment records here are TEST only.' : 'TEST order entry, kitchen dispatch, billing, payment records and print simulation are available. Credit notes and refunds are TEST records only. Cash counts and day closes here are TEST records. Production activation remains pending.'}</span>
        </div>
        {page === 'overview' && system.fresh && !system.failed && system.health?.checks.backup.state === 'unavailable' && <div className="ab-banner notice notice-banner backup-alert" role="alert">
          <strong>Backup needs attention</strong><span>{system.health.checks.backup.detail}</span>
          {session.capabilities.includes('backups.manage') && canManageSettings ? <button type="button" className="ab-btn" onClick={() => { setBackupRequest(count => count + 1); navigate('configuration'); }}>Review backups</button> : <span>Tell the owner; backups are reviewed in Settings.</span>}
        </div>}
        {session.capabilities.includes('business-day.view') && <div hidden={page !== 'overview'}><BusinessDayScreen session={session} connected={system.fresh && !system.failed} onSessionChanged={onSessionChanged} onDayChanged={setBusinessDate} onReviewBackups={session.capabilities.includes('backups.manage') && canManageSettings ? () => { setBackupRequest(count => count + 1); navigate('configuration'); } : null} /></div>}
        {page === 'overview' && <Overview health={system.health} fresh={system.fresh} failed={system.failed} onSetup={() => navigate('settings')} />}
        {page === 'staff' && canManageStaff && <StaffAccess session={session} onSessionChanged={onSessionChanged} />}
        {tablesVisited && session.capabilities.includes('tables.view') && <div hidden={page !== 'tables'}><TablesScreen session={session} connected={system.fresh && !system.failed} visible={page === 'tables'} onSessionChanged={onSessionChanged} onConfigure={() => navigate('configuration')} /></div>}
        {kitchenVisited&&<div hidden={page!=='kitchen'}><Suspense fallback={<p role="status">Loading kitchen workspace...</p>}><KitchenScreen session={session} connected={system.fresh && !system.failed} visible={page==='kitchen'} onSessionChanged={onSessionChanged} onActivity={setKitchenActivity}/></Suspense></div>}
        {billsVisited && canBill && <div hidden={page !== 'bills'}><Suspense fallback={<p role="status">Loading issued bills…</p>}><BillsScreen session={session} connected={system.fresh && !system.failed} visible={page === 'bills'} onSessionChanged={onSessionChanged} onActivity={setBillsActivity} /></Suspense></div>}
        {posVisited && session.capabilities.includes('orders.manage') && <div hidden={page !== 'pos'}><Suspense fallback={<p role="status">Loading order entry…</p>}><PosScreen session={session} connected={system.fresh && !system.failed} visible={page === 'pos'} onSessionChanged={onSessionChanged} onActivity={setPosActivity} /></Suspense></div>}
        {settingsVisited && canManageSettings && <div hidden={page !== 'configuration'}><Suspense fallback={<p role="status">Loading restaurant settings…</p>}><SettingsScreen session={session} connected={system.fresh && !system.failed} onSessionChanged={onSessionChanged} openBackup={backupRequest} /></Suspense></div>}
        {catalogueVisited && session.staff.role !== 'kitchen' && <div hidden={page !== 'catalogue'}><CatalogueScreen session={session} connected={system.fresh && !system.failed} onSessionChanged={onSessionChanged} /></div>}
        {page === 'settings' && <section className="setup-grid" aria-label="Setup notes">{setupNotes.map(([title, detail]) => <article className="ab-panel" key={title}><h2 className="ab-panel-title">{title}</h2><p>{detail}</p></article>)}</section>}
        <footer>Al Bayt Restaurant <span>{system.health ? `v${system.health.version}` : 'Version pending'} · Pre-opening only</span></footer>
      </div>
    </main>
  </div>;
}

function Overview({ health, fresh, failed, onSetup }: { health: SystemHealth | null; fresh: boolean; failed: boolean; onSetup: () => void }) {
  return <>
    <section aria-labelledby="health-heading">
      <div className="section-heading">
        <h2 className="ab-panel-title" id="health-heading">System health</h2>
        <span>{health ? `Last checked ${new Date(health.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST${fresh ? '' : ' · stale'}` : 'Awaiting first status'}</span>
      </div>
      <div className="health-grid">{(['service', 'database', 'storage', 'printer', 'backup', 'sync'] as const).map(key => {
        const check = health?.checks[key];
        const state = fresh ? check?.state ?? 'unknown' : 'unknown';
        return <article className="ab-panel health-card" key={key}>
          <div className="card-top"><h3>{key === 'sync' ? 'Menu sync' : key}</h3><span className="ab-badge" data-tone={state === 'healthy' ? 'success' : state === 'unavailable' ? 'danger' : 'warning'}>{healthLabels[state]}</span></div>
          <p>{fresh ? check?.detail ?? 'Waiting for status' : failed || health ? 'Reconnect to verify current status.' : 'Waiting for the first service response.'}</p>
        </article>;
      })}</div>
    </section>
    <section className="ab-panel opening-note">
      <h2 className="ab-panel-title">No service activity yet</h2>
      <p>Staff access, test-day opening, TEST orders, kitchen dispatch, TEST invoices, payment records, day close and verified local backups are available. Verified hardware remains pending.</p>
      <button type="button" className="ab-btn ab-btn--primary" onClick={onSetup}>Review setup notes</button>
    </section>
  </>;
}

type StaffAction = 'status' | 'unlock' | 'reset' | 'revoke';

function StaffAccess({ session, onSessionChanged }: { session: SessionView; onSessionChanged: () => void }) {
  const [staff, setStaff] = useState<StaffSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<{ staff: StaffSummary; action: StaffAction } | null>(null);
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [loginId, setLoginId] = useState('');
  const [role, setRole] = useState<Exclude<StaffRole, 'owner'>>('operator');
  const [pin, setPin] = useState('');
  const [pinConfirmation, setPinConfirmation] = useState('');
  const [reason, setReason] = useState('');
  const [actionPin, setActionPin] = useState('');
  const [actionPinConfirmation, setActionPinConfirmation] = useState('');
  const noticeRef = useRef<HTMLDivElement>(null);

  async function load() {
    setLoadError('');
    try {
      setStaff(await api.listStaff());
    } catch (caught) {
      if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
      else if (caught instanceof ApiError && caught.code === 'CSRF_REJECTED') {
        onSessionChanged();
        setLoadError('The session security check was refreshed. Retry creating the account.');
      }
      else setLoadError(displayError(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!notice) return;
    const frame = window.requestAnimationFrame(() => noticeRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [notice]);

  function checkPin(value: string, confirmation: string) {
    if (value !== confirmation) return 'The PINs do not match.';
    if (!/^\d{6,12}$/.test(value) || /^(\d)\1+$/.test(value)) return 'Use a 6–12 digit PIN that is not one repeated digit.';
    return '';
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (displayName.trim().length < 2) {
      setLoadError('Enter a display name of at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(loginId.trim())) {
      setLoadError('Enter a valid staff ID using 3–32 supported characters.');
      return;
    }
    const validation = checkPin(pin, pinConfirmation);
    if (validation) {
      setLoadError(validation);
      return;
    }
    setBusy(true);
    setLoadError('');
    setNotice('');
    try {
      const created = await api.createStaff({ displayName, loginId, role, credentialKind: 'pin', credential: pin }, session.csrfToken);
      setDisplayName(''); setLoginId(''); setPin(''); setPinConfirmation(''); setCreateOpen(false);
      setNotice(`${created.displayName} now has an identified ${roleLabel(created.role).toLowerCase()} account.`);
      await load();
    } catch (caught) {
      if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
      else if (caught instanceof ApiError && caught.code === 'CSRF_REJECTED') {
        onSessionChanged();
        setLoadError('The session security check was refreshed. Retry the account action.');
      }
      else setLoadError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  function openAction(target: StaffSummary, action: StaffAction) {
    setSelected({ staff: target, action });
    setReason('');
    setActionPin('');
    setActionPinConfirmation('');
    setLoadError('');
    setNotice('');
  }

  async function applyAction(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (selected.action === 'reset') {
      const validation = checkPin(actionPin, actionPinConfirmation);
      if (validation) {
        setLoadError(validation);
        return;
      }
    } else if (reason.trim().length < 3) {
      setLoadError('Enter a reason of at least 3 characters for the audit record.');
      return;
    }
    setBusy(true);
    setLoadError('');
    setNotice('');
    const target = selected.staff;
    try {
      if (selected.action === 'status') await api.setStaffActive(target.id, !target.active, reason, session.csrfToken);
      if (selected.action === 'unlock') await api.unlockStaff(target.id, reason, session.csrfToken);
      if (selected.action === 'reset') await api.resetStaffCredential(target.id, actionPin, session.csrfToken);
      if (selected.action === 'revoke') await api.revokeStaffSessions(target.id, reason, session.csrfToken);
      const result = selected.action === 'status' ? `${target.displayName} was ${target.active ? 'disabled' : 'enabled'}.`
        : selected.action === 'unlock' ? `${target.displayName}'s failed-attempt lock was cleared.`
          : selected.action === 'reset' ? `${target.displayName}'s PIN was reset and existing sessions were revoked.`
            : `${target.displayName}'s other active sessions were revoked.`;
      setSelected(null);
      setNotice(result);
      await load();
    } catch (caught) {
      if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged();
      else setLoadError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  const selectedNeedsReason = selected && selected.action !== 'reset';
  return <section aria-labelledby="staff-heading">
    <div className="section-heading staff-heading">
      <div><h2 className="ab-panel-title" id="staff-heading">Individual staff accounts</h2><p className="ab-muted">Accounts are role-limited. Final permission and approval limits remain pending owner review.</p></div>
      <button className="ab-btn ab-btn--primary" type="button" aria-expanded={createOpen} onClick={() => { setCreateOpen(!createOpen); setSelected(null); setLoadError(''); }}>Add staff account</button>
    </div>
    <div className="ab-banner policy-banner"><strong>Current development policy</strong><span>Operators use order and billing access; kitchen staff use kitchen access. These conservative mappings are configurable defaults, not final owner approval.</span></div>
    <div className="sr-live" aria-live="polite">{notice}</div>
    {notice && <div ref={noticeRef} className="result-banner" role="status" tabIndex={-1}>{notice}</div>}
    {loadError && <div className="ab-banner staff-error" role="alert">{loadError}</div>}
    {createOpen && <form className="ab-panel staff-form" onSubmit={create} noValidate>
      <div className="section-heading"><div><h3>Create staff account</h3><p className="ab-muted">Use a unique identity. Enter a private PIN with the staff member present before operational use.</p></div><span className="ab-badge" data-tone="warning">PRE-OPENING</span></div>
      <div className="form-grid">
        <div className="ab-field"><label className="ab-label" htmlFor="new-name">Display name</label><input className="ab-input" id="new-name" value={displayName} onChange={event => setDisplayName(event.target.value)} minLength={2} maxLength={80} required disabled={busy} /></div>
        <div className="ab-field"><label className="ab-label" htmlFor="new-login">Staff ID</label><input className="ab-input" id="new-login" value={loginId} onChange={event => setLoginId(event.target.value)} pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,31}" minLength={3} maxLength={32} autoCapitalize="none" required disabled={busy} /><span className="ab-hint">3–32 letters, numbers, full stops, dashes or underscores.</span></div>
        <div className="ab-field"><label className="ab-label" htmlFor="new-role">Role</label><select className="ab-input" id="new-role" value={role} onChange={event => setRole(event.target.value as typeof role)} disabled={busy}><option value="operator">Operator</option><option value="kitchen">Kitchen</option></select></div>
        <div className="ab-field"><label className="ab-label" htmlFor="new-pin">Initial staff PIN</label><input className="ab-input credential-input" id="new-pin" type="password" inputMode="numeric" pattern="[0-9]*" value={pin} onChange={event => setPin(event.target.value)} minLength={6} maxLength={12} autoComplete="new-password" required disabled={busy} /><span className="ab-hint">6–12 digits; not one repeated digit.</span></div>
        <div className="ab-field"><label className="ab-label" htmlFor="new-pin-confirmation">Confirm initial PIN</label><input className="ab-input credential-input" id="new-pin-confirmation" type="password" inputMode="numeric" pattern="[0-9]*" value={pinConfirmation} onChange={event => setPinConfirmation(event.target.value)} minLength={6} maxLength={12} autoComplete="new-password" required disabled={busy} /></div>
      </div>
      <div className="form-actions"><button className="ab-btn ab-btn--primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button><button className="ab-btn" type="button" onClick={() => setCreateOpen(false)} disabled={busy}>Cancel</button></div>
    </form>}
    {selected && <form className="ab-panel staff-form action-form" onSubmit={applyAction} noValidate>
      <div><p className="eyebrow">ACCOUNT ACTION</p><h3>{selected.action === 'status' ? `${selected.staff.active ? 'Disable' : 'Enable'} ${selected.staff.displayName}` : selected.action === 'unlock' ? `Unlock ${selected.staff.displayName}` : selected.action === 'reset' ? `Reset PIN for ${selected.staff.displayName}` : `Revoke sessions for ${selected.staff.displayName}`}</h3></div>
      {selected.action === 'reset' ? <div className="form-grid compact-grid">
        <div className="ab-field"><label className="ab-label" htmlFor="action-pin">New PIN</label><input className="ab-input credential-input" id="action-pin" type="password" inputMode="numeric" value={actionPin} onChange={event => setActionPin(event.target.value)} minLength={6} maxLength={12} autoComplete="new-password" required disabled={busy} /></div>
        <div className="ab-field"><label className="ab-label" htmlFor="action-pin-confirmation">Confirm new PIN</label><input className="ab-input credential-input" id="action-pin-confirmation" type="password" inputMode="numeric" value={actionPinConfirmation} onChange={event => setActionPinConfirmation(event.target.value)} minLength={6} maxLength={12} autoComplete="new-password" required disabled={busy} /></div>
      </div> : <div className="ab-field"><label className="ab-label" htmlFor="action-reason">Reason for audit record</label><textarea className="ab-input reason-input" id="action-reason" value={reason} onChange={event => setReason(event.target.value)} minLength={3} maxLength={500} aria-describedby="action-reason-hint" required disabled={busy} /><span className="ab-hint" id="action-reason-hint">Enter at least 3 characters. This reason is retained in the audit record.</span></div>}
      <p className="ab-muted action-consequence">{selected.action === 'status' && selected.staff.active ? 'Disabling this account also revokes all of its active sessions.' : selected.action === 'reset' ? 'Resetting the PIN revokes all existing sessions for this account.' : selected.action === 'revoke' ? selected.staff.id === session.staff.id ? 'Your current session remains active; other sessions for this owner are revoked.' : 'All other active sessions for this account will be ended.' : 'This clears the temporary failed-attempt lock and records the reason.'}</p>
      <div className="form-actions"><button className={`ab-btn ${selected.action === 'status' && selected.staff.active ? 'ab-btn--danger' : 'ab-btn--primary'}`} type="submit" disabled={busy || (Boolean(selectedNeedsReason) && reason.trim().length < 3)}>{busy ? 'Applying…' : 'Confirm action'}</button><button className="ab-btn" type="button" onClick={() => setSelected(null)} disabled={busy}>Cancel</button></div>
    </form>}
    {loading ? <div className="ab-panel loading-panel" role="status">Loading staff accounts…</div> : staff.length === 0 ? <div className="ab-panel empty-panel"><h3>No staff accounts found</h3><p>Reconnect and retry. Initial owner setup must exist before staff can be managed.</p><button className="ab-btn" type="button" onClick={() => { setLoading(true); void load(); }}>Retry</button></div> : <div className="staff-list">{staff.map(person => {
      const locked = Boolean(person.lockedUntil && person.lockedUntil > new Date().toISOString());
      return <article className="ab-panel staff-card" key={person.id}>
        <div className="staff-card-main">
          <div className="staff-avatar" aria-hidden="true">{person.displayName.slice(0, 1).toUpperCase()}</div>
          <div><h3>{person.displayName}</h3><p>{person.loginId} · {roleLabel(person.role)}</p></div>
        </div>
        <div className="staff-statuses">
          <span className="ab-badge" data-tone={person.active ? 'success' : 'danger'}>{person.active ? 'Active' : 'Disabled'}</span>
          {locked && <span className="ab-badge" data-tone="warning">Locked until {new Date(person.lockedUntil!).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</span>}
          <span className="session-count">{person.activeSessions} active {person.activeSessions === 1 ? 'session' : 'sessions'}</span>
        </div>
        <div className="staff-actions" aria-label={`Actions for ${person.displayName}`}>
          {person.role !== 'owner' && <button className="ab-btn" type="button" onClick={() => openAction(person, 'status')}>{person.active ? 'Disable' : 'Enable'}</button>}
          {person.role !== 'owner' && <button className="ab-btn" type="button" onClick={() => openAction(person, 'reset')}>Reset PIN</button>}
          {person.role !== 'owner' && locked && <button className="ab-btn" type="button" onClick={() => openAction(person, 'unlock')}>Unlock account</button>}
          {(person.activeSessions > 0 || person.role === 'owner') && <button className="ab-btn" type="button" onClick={() => openAction(person, 'revoke')}>Revoke sessions</button>}
          {person.role === 'owner' && <span className="owner-protection">Owner status and recovery are protected by the handover procedure.</span>}
        </div>
      </article>;
    })}</div>}
  </section>;
}
