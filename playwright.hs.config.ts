import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/hs',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4404', browserName: 'chromium', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'pnpm exec vite dev --config vite.hs.config.ts --host 127.0.0.1 --port 4404 --strictPort', url: 'http://127.0.0.1:4404/ham-sarnevesht', reuseExistingServer: false, timeout: 120000 },
})
