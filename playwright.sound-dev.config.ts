import {defineConfig,devices} from '@playwright/test';
const port=Number(process.env.PW_PORT||5253),base=`http://127.0.0.1:${port}/`;
export default defineConfig({testDir:'./tests',testMatch:['**/sound-model.spec.ts','**/sound-store.spec.ts'],workers:1,use:{...devices['Desktop Chrome'],baseURL:base,launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}},webServer:{command:`node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,url:base,reuseExistingServer:false,timeout:30000}});
