import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  testIgnore: ['**/catalogue.spec.ts', '**/business-day.spec.ts', '**/tables.spec.ts', '**/sessions.spec.ts', '**/orders.spec.ts', '**/kitchen.spec.ts', '**/backup.spec.ts', '**/bills.spec.ts', '**/payments.spec.ts', '**/corrections.spec.ts', '**/day-close.spec.ts'],
  workers: 1,
  outputDir: 'test-results/core',
  reporter: [['list'], ['json', { outputFile: 'test-results/browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14311', channel: 'msedge', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs', url: 'http://127.0.0.1:14311/api/health', reuseExistingServer: false, timeout: 30000 },
});
