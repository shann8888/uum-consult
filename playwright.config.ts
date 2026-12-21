import { defineConfig, devices } from '@playwright/test';

const url = 'http://127.0.0.1:4181';
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 45_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: url, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'node build/server/index.js --seed-demo', url,
    env: { DATA_FILE: ':memory:', PORT: '4181', HOST: '127.0.0.1', COOKIE_SECURE: '0', APP_ORIGIN: url }, timeout: 45_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ...(process.env.TEST_EDGE === '1' ? [{ name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } }] : []),
  ],
});
