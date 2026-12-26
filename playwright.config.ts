// End-to-end tests in a real browser against the whole app (e2e/server.js). Run with `npm run e2e`.
import { defineConfig, devices } from '@playwright/test';
import type {TestOptions} from './src/e2e/fixtures';
import { IPAD_MINI_2 } from './src/e2e/safari12';

const PORT = parseInt(process.env.E2E_PORT || '', 10) || 3100;

export default defineConfig<TestOptions>({
  testDir: '.build/test-runtime/e2e',
  // All tests share one server and database
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The whole runs again on the iPad mini 2 that judges still use, on a stand-in for its Safari 12
    // (e2e/safari12.js). Its page served again, Chromium takes it for one from elsewhere and keeps
    // it from reaching localhost (the socket.io connection) without the flag
    {
      name: 'ios12',
      testMatch: 'scenarios.spec.js',
      use: {
        ...IPAD_MINI_2,
        safari12: true,
        launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks'] },
      },
    },
  ],
  globalTeardown: './.build/test-runtime/e2e/teardown.js',
  webServer: {
    command: 'cd .build/test-runtime && node e2e/server.js',
    url: `http://localhost:${PORT}/home`,
    env: { E2E_PORT: String(PORT) },
    timeout: 120 * 1000,
    reuseExistingServer: false,
    stdout: 'pipe',
  },
});
