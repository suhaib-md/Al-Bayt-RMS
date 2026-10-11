import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/orders.spec.ts', workers: 1, outputDir: 'test-results/orders',
  reporter: [['list'], ['json', { outputFile: 'test-results/orders-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14316', channel: 'msedge', viewport: { width: 1366, height: 768 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --orders', url: 'http://127.0.0.1:14316/api/health', reuseExistingServer: false, timeout: 30000 },
});
