import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import type { SystemHealth } from '../shared/contracts';

const labels = { healthy: 'Healthy', unavailable: 'Unavailable', unknown: 'Unknown', 'not-configured': 'Not configured' };
const setup = [
  ['Equipment', 'Windows 11 selected. Laptop, printers and network still need verification.'],
  ['Tables', 'Plan for about 10–12 tables, with adjustable labels and capacities.'],
  ['Payments', 'Cash and manually verified UPI selected for the initial setup.'],
  ['Tax and billing', 'Registration, tax profiles and invoice wording await client and accountant review.'],
  ['Operating policies', 'Staff permissions, day closing and table clearance will be configurable.'],
  ['Backup and recovery', 'Destination, retention and recovery responsibilities await confirmation.'],
  ['Menu and privacy', 'Catalogue, customer-data needs and retention await client review.'],
  ['Scope and support', 'Baseline scope selected. Optional modules excluded; commercial terms remain separate.'],
];
const planned = ['POS', 'Tables', 'Kitchen', 'Bills', 'Reports', 'Menu'];

export function App() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [connected, setConnected] = useState(false);
  const [received, setReceived] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState<'overview' | 'settings'>('overview');
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (menu) navigation.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(); }, [menu]);
  useEffect(() => {
    const controller = new AbortController();
    const socket = io({ autoConnect: false });
    const accept = (data: SystemHealth) => { setHealth(data); setReceived(Date.now()); setFailed(false); };
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => { setConnected(false); setFailed(true); });
    socket.on('system:health', accept);
    socket.connect();
    fetch('/api/health', { signal: controller.signal }).then(async r => {
      if (!r.ok) throw Error('Health unavailable');
      accept(await r.json() as SystemHealth);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { controller.abort(); socket.disconnect(); clearInterval(timer); };
  }, []);
  const fresh = connected && received > 0 && now - received < 35000;
  function navigate(next: typeof page) { setPage(next); setMenu(false); requestAnimationFrame(() => heading.current?.focus()); }
  return <div className="ab-rms app-shell" onKeyDown={e => { if (e.key === 'Escape' && menu) { setMenu(false); menuButton.current?.focus(); } }}>
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <aside className="sidebar" data-open={menu}>
      <div className="brand">AL BAYT<small>RESTAURANT MANAGEMENT</small></div>
      <p className="sidebar-label">WORKSPACE</p>
      <nav ref={navigation} id="workspace-nav" aria-label="Main navigation">
        <button type="button" aria-current={page === 'overview' ? 'page' : undefined} onClick={() => navigate('overview')}>Overview</button>
        {planned.map(name => <button type="button" key={name} disabled>{name}<small>Not enabled</small></button>)}
        <button type="button" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>Setup notes</button>
      </nav>
      <p className="sidebar-note">INR · Asia/Kolkata<br />English interface and printing</p>
    </aside>
    <main id="workspace" tabIndex={-1}>
      <header className="topbar">
        <button type="button" ref={menuButton} className="ab-btn menu-toggle" aria-expanded={menu} aria-controls="workspace-nav" onClick={() => setMenu(!menu)}>Menu</button>
        <span>Al Bayt / {page === 'overview' ? 'Overview' : 'Setup notes'}</span>
        <span className="connection" data-online={fresh} role="status">{fresh ? 'Local service connected' : health ? 'Disconnected · status may be outdated' : failed ? 'Local service unavailable · retrying' : 'Connecting to local service…'}</span>
      </header>
      <div className="content">
        <div className="page-heading"><div><p className="eyebrow">RESTAURANT WORKSPACE</p><h1 ref={heading} tabIndex={-1} className="ab-page-title">{page === 'overview' ? 'Preparing for first service.' : 'Your opening checklist.'}</h1><p className="subtitle">{page === 'overview' ? 'A clear view of setup and service availability.' : 'Recorded planning choices. Final client configuration is still pending.'}</p></div><span className="ab-badge">{health?.environment === 'training' ? 'TEST / TRAINING' : health?.environment ?? 'Connecting'}</span></div>
        <div className="ab-banner notice"><strong>Setup stage · not ready for trading</strong><span>Orders, payments and printing are not enabled. No business day is open.</span></div>
        {page === 'overview' ? <>
          <section aria-labelledby="health-heading"><div className="section-heading"><h2 className="ab-panel-title" id="health-heading">System health</h2><span>{health ? `Last checked ${new Date(health.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST${fresh ? '' : ' · stale'}` : 'Awaiting first status'}</span></div>
            <div className="health-grid">{(['service', 'database', 'storage', 'printer', 'backup', 'sync'] as const).map(key => {
              const check = health?.checks[key]; const state = fresh ? check?.state ?? 'unknown' : 'unknown';
              return <article className="ab-panel health-card" key={key}><div className="card-top"><h3>{key === 'sync' ? 'Menu sync' : key}</h3><span className="ab-badge" data-tone={state === 'healthy' ? 'success' : state === 'unavailable' ? 'danger' : 'warning'}>{labels[state]}</span></div><p>{fresh ? check?.detail ?? 'Waiting for status' : failed || health ? 'Reconnect to verify current status.' : 'Waiting for the first service response.'}</p></article>;
            })}</div>
          </section>
          <section className="ab-panel opening-note"><h2 className="ab-panel-title">No service activity yet</h2><p>Staff access and restaurant workflows are being prepared. Available setup information is shown here without sample sales or transactions.</p><button type="button" className="ab-btn ab-btn--primary" onClick={() => navigate('settings')}>Review setup notes</button></section>
        </> : <section className="setup-grid" aria-label="Setup notes">{setup.map(([title, detail]) => <article className="ab-panel" key={title}><h2 className="ab-panel-title">{title}</h2><p>{detail}</p></article>)}</section>}
        <footer>Al Bayt Restaurant <span>{health ? `v${health.version}` : 'Version pending'} · Setup only</span></footer>
      </div>
    </main>
  </div>;
}
