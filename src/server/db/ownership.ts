import { closeSync, mkdirSync, openSync, realpathSync, unlinkSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, basename, join } from 'node:path';

// Fail closed after a crash. Maintenance verifies the owner stopped before removing a stale lock.
export function acquireOwnership(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  const canonical = existsSync(path) ? realpathSync(path) : join(realpathSync(dirname(path)), basename(path));
  const lock = canonical + '.owner-lock';
  let fd: number;
  try { fd = openSync(lock, 'wx'); }
  catch { throw new Error('Database ownership unavailable. Stop the other service or follow stale-lock recovery.'); }
  try { writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() })); }
  catch (error) { closeSync(fd); unlinkSync(lock); throw error; }
  let released = false;
  return () => { if (!released) { released = true; closeSync(fd); unlinkSync(lock); } };
}
