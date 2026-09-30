import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
mkdirSync('data/browser-checks', { recursive: true });
const directory = mkdtempSync(resolve('data/browser-checks/run-'));
process.env.RMS_ENV = 'training';
process.env.RMS_PORT = '14311';
process.env.RMS_DATABASE_PATH = join(directory, 'training.sqlite');
process.env.RMS_MAINTENANCE = 'false';
await import('../dist/server/src/server/index.js');
