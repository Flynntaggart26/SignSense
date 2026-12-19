import { defineConfig, devices } from '@playwright/test';
export default defineConfig({testDir:'./tests',use:{...devices['Desktop Chrome'],baseURL:'http://127.0.0.1:5180/'},webServer:{command:'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5180',url:'http://127.0.0.1:5180/',reuseExistingServer:!process.env.CI,env:{NO_PROXY:'localhost,127.0.0.1',no_proxy:'localhost,127.0.0.1'}}});
