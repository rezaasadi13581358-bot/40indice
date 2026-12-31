import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./tests/gateway',use:{baseURL:'http://127.0.0.1:4406',browserName:'chromium'},webServer:{command:'pnpm exec vite preview --config vite.render.config.ts --host 127.0.0.1 --port 4406 --strictPort',url:'http://127.0.0.1:4406',reuseExistingServer:false,timeout:60000}})
