import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/backup.spec.ts', workers: 1, timeout: 150_000, outputDir: 'test-results/backup',
  reporter: [['list'], ['json', { outputFile: 'test-results/backup-browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:14318', channel: 'msedge', viewport: { width: 1366, height: 768 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/browser-server.mjs --backup', url: 'http://127.0.0.1:14318/api/health', reuseExistingServer: false, timeout: 30000 },
});
