import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/sessions.spec.ts', workers: 1, outputDir: 'test-results/sessions',
  reporter: [['list'], ['json', { outputFile: 'test-results/sessions-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14315', channel: 'msedge', viewport: { width: 1366, height: 768 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --sessions', url: 'http://127.0.0.1:14315/api/health', reuseExistingServer: false, timeout: 30000 },
});
