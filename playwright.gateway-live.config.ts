import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./tests/gateway-live',reporter:[['list'],['html',{open:'never'}]],use:{baseURL:'https://negar-man-rc2.onrender.com',browserName:'chromium',trace:'retain-on-failure',screenshot:'only-on-failure'},workers:1,timeout:60000})
