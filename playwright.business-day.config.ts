import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/business-day.spec.ts', workers: 1,
  outputDir: 'test-results/business-day',
  reporter: [['list'], ['json', { outputFile: 'test-results/business-day-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14313', channel: 'msedge', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --business-day', url: 'http://127.0.0.1:14313/api/health', reuseExistingServer: false, timeout: 30000 },
});
