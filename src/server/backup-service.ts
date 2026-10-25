import { createHash } from 'node:crypto';
import { constants, createReadStream } from 'node:fs';
import { access, copyFile, mkdir, readFile, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from './config.js';
import type { DatabaseExecutor } from './db/executor.js';
import { backupReference, type ExternalCopyTask, type ExternalResult } from '../shared/backup-contracts.js';

class Mismatch extends Error {}
function sha256File(path: string) {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(path).on('data', chunk => hash.update(chunk)).on('error', reject).on('end', () => resolve(hash.digest('hex')));
  });
}
const exists = (path: string) => stat(path).then(() => true, () => false);
const limited = <T>(work: Promise<T>, milliseconds: number) => Promise.race([work, new Promise<never>((_resolve, reject) => { setTimeout(() => reject(new Error('timeout')), milliseconds).unref(); })]);

/** A removable or network destination can hang or vanish, so it is only ever touched here, never by the database owner. */
export async function probeDestination(path: string | null): Promise<{ available: boolean; device: number | null; present?: string[] }> {
  if (!path) return { available: false, device: null };
  try {
    const folder = await limited(stat(path), 3000);
    if (!folder.isDirectory()) return { available: false, device: null };
    await limited(access(path, constants.W_OK), 3000);
    return { available: true, device: folder.dev, present: (await limited(readdir(path), 3000)).filter(name => backupReference.test(name)) };
  } catch { return { available: false, device: null }; }
}

/** Copies into a partial folder, re-reads the copy against the recorded checksum, and only then gives it its final name. */
export async function copyBackupToDestination(task: ExternalCopyTask, destination: string): Promise<{ ok: boolean; detail: string }> {
  if (!backupReference.test(task.reference)) return { ok: false, detail: 'Unexpected backup reference; nothing was copied.' };
  const work = join(destination, '.incomplete-' + task.reference), final = join(destination, task.reference);
  const matches = async (folder: string) => (await stat(join(folder, 'database.sqlite'))).size === task.sizeBytes && await sha256File(join(folder, 'database.sqlite')) === task.sha256
    && (await readFile(join(folder, 'manifest.json'))).equals(await readFile(join(task.source, 'manifest.json')));
  try {
    if (await exists(final)) {
      if (await matches(final).catch(() => false)) return { ok: true, detail: 'Already present and verified against the recorded checksum.' };
      return { ok: false, detail: 'A different folder with this name already exists at the destination; it was left untouched.' };
    }
    await rm(work, { recursive: true, force: true });
    await mkdir(work);
    for (const name of ['database.sqlite', 'manifest.json']) await copyFile(join(task.source, name), join(work, name), constants.COPYFILE_EXCL);
    if (!await matches(work)) throw new Mismatch();
    await rename(work, final);
    return { ok: true, detail: 'Copied and verified against the recorded checksum.' };
  } catch (error) {
    await rm(work, { recursive: true, force: true }).catch(() => {});
    return { ok: false, detail: error instanceof Mismatch ? 'The copy did not match its recorded checksum and was discarded.' : 'The separate destination could not be written.' };
  }
}

/** Schedules backups and maintains separate copies. File work on the destination runs outside the database worker. */
export function startBackupService(executor: DatabaseExecutor, config: Config, intervalMs = 5000) {
  let stopped = false, local: Promise<void> | null = null, separate: Promise<void> | null = null;
  async function copyCycle() {
    if (!config.backupExternalPath) return;
    const work = await executor.backupExternalWork(await probeDestination(config.backupExternalPath));
    if (!work.copies.length && !work.prune.length) return;
    const result: ExternalResult = { copied: [], pruned: [] };
    for (const task of work.copies) result.copied.push({ id: task.id, ...(await copyBackupToDestination(task, config.backupExternalPath)) });
    for (const copy of work.prune) {
      if (!backupReference.test(copy.reference)) continue;
      try { await rm(join(config.backupExternalPath, copy.reference), { recursive: true }); result.pruned.push(copy.id); } catch { /* Still listed on a later cycle. */ }
    }
    await executor.finishBackupExternal(result);
  }
  // Separate latches: a stalled drive or share must never hold up local backups. Failures are durable records; the next cycle retries.
  const tick = () => {
    local ??= executor.backupTick().catch(() => {}).finally(() => { local = null; });
    if (config.backupExternalPath) separate ??= copyCycle().catch(() => {}).finally(() => { separate = null; });
    return Promise.all([local, separate]).then(() => {});
  };
  const timer = setInterval(() => { if (!stopped) void tick(); }, intervalMs);
  void tick();
  return { tick, stop: async () => {
    stopped = true; clearInterval(timer); await local;
    // A copy blocked inside the operating system cannot be cancelled; do not let it hold shutdown.
    await Promise.race([separate, new Promise(resolve => { setTimeout(resolve, 5000).unref(); })]);
  } };
}
