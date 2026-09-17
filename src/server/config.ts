import { resolve } from 'node:path';
import { z } from 'zod';

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = z.object({
    RMS_ENV: z.enum(['development', 'test', 'production']).default('development'),
    RMS_PORT: z.coerce.number().int().min(1024).max(65535).default(4310),
    RMS_DATABASE_PATH: z.string().min(1).optional(),
  }).parse(env);
  if (parsed.RMS_ENV === 'production' && !parsed.RMS_DATABASE_PATH) {
    throw new Error('Production requires an explicit RMS_DATABASE_PATH in a separate data directory.');
  }
  const databasePath = resolve(parsed.RMS_DATABASE_PATH ?? `data/${parsed.RMS_ENV}.sqlite`);
  if (parsed.RMS_ENV === 'production' && databasePath === resolve('data/development.sqlite')) {
    throw new Error('Production cannot use the default development database.');
  }
  return { environment: parsed.RMS_ENV, port: parsed.RMS_PORT, host: '127.0.0.1', databasePath } as const;
}
export type Config = ReturnType<typeof readConfig>;
