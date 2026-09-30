import { appendFileSync, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { dirname } from 'node:path';
export interface Diagnostic { requestId: string; method: string; status: number; code: string }
export function diagnosticLogger(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  return (entry: Diagnostic) => {
    try {
      if (existsSync(path) && statSync(path).size >= 1024 * 1024) {
        if (existsSync(path + '.2')) unlinkSync(path + '.2');
        if (existsSync(path + '.1')) renameSync(path + '.1', path + '.2');
        renameSync(path, path + '.1');
      }
      // Allowlist excludes URL/query, headers, body, SQL and exception details.
      appendFileSync(path, JSON.stringify({ at: new Date().toISOString(), requestId: entry.requestId, method: entry.method, status: entry.status, code: entry.code }) + '\n');
    } catch { console.error('Diagnostic log unavailable.'); }
  };
}
