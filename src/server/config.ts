import { resolve } from 'node:path';
import { z } from 'zod';

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const result = z.object({
    RMS_ENV: z.enum(['development', 'test', 'training', 'production']).default('development'),
    RMS_PORT: z.coerce.number().int().min(1024).max(65535).default(4310),
    RMS_DATABASE_PATH: z.string().trim().min(1).optional(),
    RMS_MAINTENANCE: z.enum(['true', 'false']).default('false'),
    RMS_AUTH_IDLE_MINUTES: z.coerce.number().int().min(1).max(240).default(10),
    RMS_AUTH_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    RMS_AUTH_SESSION_HOURS: z.coerce.number().int().min(1).max(24).default(8),
    RMS_PRINT_PAUSED: z.enum(['true', 'false']).default('false'),
  }).safeParse(env);
  if (!result.success) throw new Error('Invalid server configuration. Check the documented RMS environment values.');
  const parsed = result.data;
  if (parsed.RMS_ENV === 'production' && !parsed.RMS_DATABASE_PATH) {
    throw new Error('Production requires an explicit RMS_DATABASE_PATH in a separate data directory.');
  }
  const databasePath = resolve(parsed.RMS_DATABASE_PATH ?? `data/${parsed.RMS_ENV}.sqlite`);
  if (parsed.RMS_ENV === 'production' && ['development', 'test', 'training'].some(e => databasePath.toLowerCase() === resolve(`data/${e}.sqlite`).toLowerCase())) {
    throw new Error('Production cannot use a default development, test or training database.');
  }
  if (parsed.RMS_DATABASE_PATH?.startsWith('\\\\') || parsed.RMS_DATABASE_PATH?.startsWith('//')) throw new Error('A local database path is required.');
  return {
    environment: parsed.RMS_ENV,
    port: parsed.RMS_PORT,
    host: '127.0.0.1',
    databasePath,
    maintenance: parsed.RMS_MAINTENANCE === 'true',
    printPaused: parsed.RMS_PRINT_PAUSED === 'true',
    auth: {
      idleMinutes: parsed.RMS_AUTH_IDLE_MINUTES,
      lockoutMinutes: parsed.RMS_AUTH_LOCKOUT_MINUTES,
      sessionHours: parsed.RMS_AUTH_SESSION_HOURS,
      maxFailures: 5 as const,
    },
  } as const;
}
export type Config = ReturnType<typeof readConfig>;
