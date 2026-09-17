import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { SystemHealth } from '../shared/contracts';
import { decisions, modules } from '../shared/roadmap';

const labels = { healthy: 'Healthy', unavailable: 'Unavailable', unknown: 'Unknown', 'not-configured': 'Not configured' };

export function App() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [connected, setConnected] = useState(false);
  const [page, setPage] = useState<'overview' | 'decisions'>('overview');
  useEffect(() => {
    const controller = new AbortController();
    const socket = io({ autoConnect: false });
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('system:health', (data: SystemHealth) => setHealth(data));
    socket.connect();
    fetch('/api/health', { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Health unavailable');
      setHealth(await response.json() as SystemHealth);
    }).catch(() => { /* Connection banner remains authoritative. */ });
    return () => { controller.abort(); socket.disconnect(); };
  }, []);

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark">AB</span><span>AL BAYT<small>RESTAURANT MANAGEMENT</small></span></a>
      <div className="sidebar-section">WORKSPACE</div>
      <nav aria-label="Main navigation">
        <button aria-current={page === 'overview' ? 'page' : undefined} onClick={() => setPage('overview')}>Overview <span>01</span></button>
        <button aria-current={page === 'decisions' ? 'page' : undefined} onClick={() => setPage('decisions')}>Setup decisions <span>13</span></button>
      </nav>
      <div className="sidebar-note"><span className="dot" /> Local-first foundation<p>Vellore, Tamil Nadu<br />INR · Asia/Kolkata<br />English interface & printing</p></div>
    </aside>
    <main>
      <header className="topbar"><span>Al Bayt / {page === 'overview' ? 'Overview' : 'Setup decisions'}</span><span className={`connection ${connected ? 'online' : ''}`} role="status">{connected ? 'Local service connected' : 'Disconnected · waiting for local service'}</span></header>
      <div className="content">
        <div className="page-heading"><div><p className="eyebrow">YOUR RESTAURANT, ONE WORKSPACE</p><h1>{page === 'overview' ? 'A foundation for service.' : 'Before the first service.'}</h1><p className="subtitle">{page === 'overview' ? 'The local RMS workspace is ready for development.' : 'Client decisions from SRS section 19. All remain open until recorded and approved.'}</p></div><span className="version">v{health?.version ?? '0.1.0'} / {health?.environment ?? 'Connecting'}</span></div>
        <div className="notice"><strong>Setup stage · not ready for trading</strong><span>Orders, payments and printing are not enabled. Hardware and operating policies still need approval.</span></div>
        {page === 'overview' ? <>
          <section aria-labelledby="health-heading"><div className="section-heading"><h2 id="health-heading">System health</h2><span>{health ? `Last checked ${new Date(health.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST${connected ? '' : ' · stale'}` : 'Awaiting local API'}</span></div>
            <div className="health-grid">{(['service', 'database', 'storage', 'printer', 'backup', 'sync'] as const).map(key => {
              const check = health?.checks[key];
              const state = connected ? check?.state ?? 'unknown' : 'unknown';
              return <article className="health-card" key={key}><div className="card-top"><h3>{key === 'sync' ? 'Menu sync' : key}</h3><span className={`status ${state}`}>{labels[state]}</span></div><p>{connected ? check?.detail ?? 'Waiting for status' : 'Reconnect to verify current status'}</p></article>;
            })}</div>
          </section>
          <section aria-labelledby="modules-heading"><div className="section-heading"><h2 id="modules-heading">Implementation map</h2><span>SRS v2.0 · baseline scope</span></div><div className="module-grid">{modules.map((module, index) => <article className="module-card" key={module.name}><div className="module-number">0{index + 1}</div><div><div className="card-top"><h3>{module.name}</h3><span className="milestone">{module.gate}</span></div><p>{module.description}</p><div className="module-footer"><code>{module.ids}</code><span>Planned</span></div></div></article>)}</div></section>
          <div className="next-step"><div><p className="eyebrow">NEXT STEP</p><h2>Resolve the operating details.</h2><p>Confirm the laptop, printers and client policies before the affected workflows are built.</p></div><button onClick={() => setPage('decisions')}>Review 13 decisions <span aria-hidden="true">→</span></button></div>
        </> : <section className="decision-list" aria-label="Open client decisions">{decisions.map(([id, title, gate]) => <article className="decision" key={id}><code>{id}</code><div><h2>{title}</h2><p>Required: {gate}</p></div><span className="status not-configured">Open</span></article>)}</section>}
        <footer>Al Bayt Restaurant <span>Local development · SRS AB-RMS-SRS-002 · No live restaurant data</span></footer>
      </div>
    </main>
  </div>;
}
