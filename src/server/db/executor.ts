import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import type { Config } from '../config.js';
import type { SystemHealth } from '../../shared/contracts.js';
import { AppError } from '../errors.js';

export function createExecutor(config: Config) {
  const compiled = new URL('./worker.js', import.meta.url);
  const source = new URL('./worker.ts', import.meta.url);
  const worker = existsSync(compiled) ? new Worker(compiled, { workerData: config }) : new Worker(`import('tsx/esm/api').then(async ({ register }) => { register(); await import(${JSON.stringify(source.href)}); });`, { eval: true, workerData: config });
  let sequence = 0;
  let stopped = false;
  let closing = false;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  function fail() {
    stopped = true;
    for (const p of pending.values()) p.reject(new AppError('DATABASE_UNAVAILABLE', 503, 'The local database is unavailable.', true));
    pending.clear();
  }
  worker.on('error', fail);
  worker.on('exit', fail);
  worker.on('message', ({ id, result, error }) => {
    const p = pending.get(id); pending.delete(id);
    if (error) p?.reject(new AppError('DATABASE_UNAVAILABLE', 503, 'The local database is unavailable.', true));
    else p?.resolve(result);
  });
  function request(type: 'health' | 'close') {
    if (stopped || (closing && type !== 'close')) return Promise.reject(new AppError('DATABASE_UNAVAILABLE', 503, 'The local database is unavailable.', true));
    if (pending.size >= 64 && type !== 'close') return Promise.reject(new AppError('DATABASE_BUSY', 503, 'The service is busy. Retry shortly.', true));
    const id = ++sequence;
    return new Promise<unknown>((resolve, reject) => { pending.set(id, { resolve, reject }); worker.postMessage({ id, type }); });
  }
  return {
    health: () => request('health') as Promise<SystemHealth>,
    close: async () => { if (closing || stopped) return; closing = true; await request('close'); },
  };
}
