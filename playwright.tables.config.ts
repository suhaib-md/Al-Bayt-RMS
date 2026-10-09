import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/tables.spec.ts', workers: 1, outputDir: 'test-results/tables',
  reporter: [['list'], ['json', { outputFile: 'test-results/tables-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14314', channel: 'msedge', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --tables', url: 'http://127.0.0.1:14314/api/health', reuseExistingServer: false, timeout: 30000 },
});
