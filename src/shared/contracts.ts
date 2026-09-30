export const APP_VERSION = '0.1.0';
export type HealthState = 'healthy' | 'unavailable' | 'unknown' | 'not-configured';
export interface HealthCheck { state: HealthState; detail: string }
export interface SystemHealth {
  version: string;
  environment: 'development' | 'test' | 'training' | 'production';
  timestamp: string;
  schemaVersion: number;
  readyForTrading: false;
  checks: Record<'service' | 'database' | 'storage' | 'printer' | 'backup' | 'sync', HealthCheck>;
}
