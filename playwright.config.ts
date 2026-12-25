import { defineConfig } from '@playwright/test';
import { GPU_FLAGS } from './tests/support/chrome.ts';

// Not the port of `npm start`, so that a running game is not in the way.
const url = `http://127.0.0.1:${process.env.PORT ?? 5197}`;

/** Uses the installed Chrome, so nothing has to be downloaded. */
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/support/compile.ts',
  outputDir: 'test-results',
  workers: 3,
  fullyParallel: true,
  // Far more than it takes, for days on which other programs need the graphics card as well.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: url,
    channel: 'chrome',
    launchOptions: { args: GPU_FLAGS },
    // Fewer pixels than on a big screen, because several games share the graphics card. Still the full layout.
    viewport: { width: 1600, height: 900 },
    locale: 'en-US',
  },
  webServer: {
    command: `npx vite preview --port ${new URL(url).port}`,
    url,
  },
});
