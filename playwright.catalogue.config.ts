import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/catalogue.spec.ts', workers: 1,
  outputDir: 'test-results/catalogue',
  reporter: [['list'], ['json', { outputFile: 'test-results/catalogue-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14312', channel: 'msedge', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --catalogue', url: 'http://127.0.0.1:14312/api/health', reuseExistingServer: false, timeout: 30000 },
});
