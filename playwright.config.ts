import { defineConfig } from '@playwright/test';

/** Uses the installed Chrome, so nothing has to be downloaded. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  workers: 2,
  fullyParallel: true,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5198',
    channel: 'chrome',
    viewport: { width: 1920, height: 1080 },
  },
  webServer: {
    command: 'npx vite preview',
    url: 'http://127.0.0.1:5198',
    reuseExistingServer: true,
  },
});
