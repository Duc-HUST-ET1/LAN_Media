import 'dotenv/config';
import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
const candidates = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const protocol = process.env.LAN_MEDIA_TEST_HTTP !== 'true' && process.env.VITE_HTTPS_KEY_FILE && process.env.VITE_HTTPS_CERT_FILE ? 'https' : 'http';
export default defineConfig({
  testDir: './tests/ui',
  timeout: 30000,
  expect: { timeout: 8000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: process.env.LAN_MEDIA_LIVE_UI === '1' ? '.ui-review/live-test-results' : '.ui-review/test-results',
  use: {
    baseURL: process.env.UI_BASE_URL || protocol + '://localhost:' + (process.env.FRONTEND_PORT || '5173'),
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 960 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 15000,
    launchOptions: {
      executablePath: process.env.UI_CHROME_PATH || candidates.find(existsSync),
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
});
