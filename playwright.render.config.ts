import { defineConfig } from '@playwright/test'
export default defineConfig({testDir:'./tests/render',use:{baseURL:'http://127.0.0.1:4405',browserName:'chromium'},webServer:{command:'pnpm exec vite preview --config vite.render.config.ts --host 127.0.0.1 --port 4405 --strictPort',url:'http://127.0.0.1:4405',reuseExistingServer:false,timeout:60000}})
