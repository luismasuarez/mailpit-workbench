import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const BASE_URL = 'http://127.0.0.1:5173'

// The public Playwright CDN is blocked from this network, so local runs use an
// already-installed browser: an explicit executable, or the system Chrome.
// CI installs the Playwright-managed Chromium and leaves both options unset.
const chromeExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
const systemChrome =
  !process.env.CI && !chromeExecutable && existsSync('/usr/bin/google-chrome')

if (chromeExecutable && !existsSync(chromeExecutable)) {
  throw new Error(
    `PLAYWRIGHT_CHROMIUM_EXECUTABLE points to a missing file: ${chromeExecutable}`,
  )
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: {
    timeout: 7_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(chromeExecutable
          ? { launchOptions: { executablePath: chromeExecutable } }
          : systemChrome
            ? { channel: 'chrome' }
            : {}),
      },
    },
  ],
  webServer: {
    command: 'pnpm dev --host 127.0.0.1 --port 5173',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
