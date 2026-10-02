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
    socket.connect();
    fetch('/api/health', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Health unavailable');
        accept(await response.json() as SystemHealth);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      controller.abort();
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
