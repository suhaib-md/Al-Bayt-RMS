import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { SystemHealth } from '../shared/contracts';

export interface SystemHealthState {
  connected: boolean;
  failed: boolean;
  fresh: boolean;
  health: SystemHealth | null;
}

export function useSystemHealth(): SystemHealthState {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [connected, setConnected] = useState(false);
  const [received, setReceived] = useState(0);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const controller = new AbortController();
    const socket = io({ autoConnect: false });
    const accept = (data: SystemHealth) => {
      setHealth(data);
      setReceived(Date.now());
      setFailed(false);
    };
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => {
      setConnected(false);
      setFailed(true);
    });
    socket.on('system:health', accept);
    let probe = 0;
    const check = () => {
      const current = ++probe;
      void fetch('/api/health', { signal: controller.signal })
        .then(async response => {
          if (!response.ok) throw new Error('Health unavailable');
          const data = await response.json() as SystemHealth;
          if (current === probe && !controller.signal.aborted) accept(data);
        })
        .catch(() => { if (current === probe && !controller.signal.aborted) setFailed(true); });
    };
    const offline = () => {
      // A transport may retain an old websocket until its heartbeat times out.
      setConnected(false); setFailed(true);
      socket.disconnect(); socket.connect(); check();
    };
    const online = () => { socket.connect(); check(); };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    socket.connect(); check();
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      controller.abort();
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      socket.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  return {
    connected,
    failed,
    fresh: connected && received > 0 && now - received < 35_000,
    health,
  };
}
