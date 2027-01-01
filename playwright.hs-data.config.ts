import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'./tests/hs-data',workers:1,retries:0,reporter:'list',
 use:{baseURL:'http://127.0.0.1:4414',browserName:'chromium',trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:{command:'pnpm exec vite dev --config vite.hs-data.config.ts --host 127.0.0.1 --port 4414 --strictPort',url:'http://127.0.0.1:4414/infra/hs-data/browser/',reuseExistingServer:false,timeout:120000}
})
