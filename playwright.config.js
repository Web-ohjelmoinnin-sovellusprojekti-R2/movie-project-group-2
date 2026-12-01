import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4175'

export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL, locale: 'en-US' },
  webServer: {
    command: 'node tests/browser/server.js',
    env: { BROWSER_TEST_ORIGIN: baseURL },
    url: baseURL,
    reuseExistingServer: false,
  },
})
