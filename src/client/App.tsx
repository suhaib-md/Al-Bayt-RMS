import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { SessionView, SetupStatus } from '../shared/auth-contracts';
import { ApiError, api } from './api';
import { LockedSession, OwnerSetup, SignIn, StartupError } from './auth-screens';
import { useSystemHealth } from './use-system-health';
import { Workspace, type WorkspacePage } from './workspace';

export function App() {
  const system = useSystemHealth();
  const [setup, setSetup] = useState<SetupStatus | null>(null);
  const [session, setSession] = useState<SessionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState('');
  const [page, setPage] = useState<WorkspacePage>('overview');

  const loadAccess = useCallback(async () => {
    setLoading(true);
    setStartupError('');
    try {
      const nextSetup = await api.setupStatus();
      setSetup(nextSetup);
      if (!nextSetup.ownerConfigured) {
        setSession(null);
        return;
      }
      try {
        setSession(await api.me());
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) setSession(null);
        else throw caught;
      }
    } catch (caught) {
      setStartupError(caught instanceof ApiError ? caught.message : 'The local RMS service could not be reached.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      setSession(await api.me());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setSession(null);
        setPage('overview');
      }
    }
  }, []);

  useEffect(() => { void loadAccess(); }, [loadAccess]);
  useEffect(() => {
    if (!session || session.locked) return;
    // Use a fresh transport after sign-in so the HttpOnly session cookie is present
    // even when the public health namespace connected before authentication.
    const socket = io('/staff', { autoConnect: false, reconnection: true, forceNew: true });
    const revalidate = () => { void refreshSession(); };
    socket.on('session:invalid', revalidate);
    socket.on('disconnect', revalidate);
    socket.on('connect_error', revalidate);
    socket.on('tables.changed', () => window.dispatchEvent(new Event('rms:tables-changed')));
    socket.on('orders.changed', () => window.dispatchEvent(new Event('rms:orders-changed')));
    socket.on('day.changed', () => window.dispatchEvent(new Event('rms:day-changed')));
    socket.on('kitchen.changed', () => window.dispatchEvent(new Event('rms:kitchen-changed')));
    socket.connect();
    return () => { socket.disconnect(); };
  }, [refreshSession, session?.sessionId, session?.locked]);

  if (loading) return <div className="ab-rms auth-shell auth-loading" role="status">
    <div className="auth-brand" aria-label="Al Bayt Restaurant Management"><span>AL BAYT</span><small>RESTAURANT MANAGEMENT</small></div>
    <p>Checking local access…</p>
  </div>;
  if (startupError || !setup) return <StartupError message={startupError || 'Access configuration could not be read.'} retry={() => void loadAccess()} system={system} />;
  if (!setup.ownerConfigured) return <OwnerSetup setup={setup} system={system} onConfigured={next => {
    setSetup({ ...setup, ownerConfigured: true, productionActivation: 'development-only' });
    setSession(next);
  }} />;
  if (!session) return <SignIn setup={setup} system={system} onSignedIn={setSession} />;
  if (session.locked) return <LockedSession session={session} system={system} onUnlocked={setSession} onSignedOut={() => {
    setSession(null);
    setPage('overview');
  }} />;
  return <Workspace
    session={session}
    system={system}
    page={page}
    setPage={setPage}
    onLocked={() => setSession(current => current ? { ...current, locked: true } : current)}
    onSignedOut={() => { setSession(null); setPage('overview'); }}
    onSessionChanged={() => void refreshSession()}
  />;
}
