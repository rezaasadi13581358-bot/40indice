import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./tests/live',reporter:[['list'],['html',{open:'never'}]],use:{baseURL:'https://ham-sarnevesht-rc1.onrender.com',browserName:'chromium',screenshot:'only-on-failure',trace:'retain-on-failure'},workers:1,timeout:60000})
