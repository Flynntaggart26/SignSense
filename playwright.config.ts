import { defineConfig, devices } from '@playwright/test';
const portValue=process.env.PW_PORT??'5181';
if(!/^\d+$/.test(portValue)||Number(portValue)<1||Number(portValue)>65535)throw new Error('PW_PORT must be an integer from 1 to 65535');
const port=Number(portValue);
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.ts',workers:2,use:{...devices['Desktop Chrome'],baseURL:`http://127.0.0.1:${port}/`,launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}},webServer:{command:`node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,url:`http://127.0.0.1:${port}/`,reuseExistingServer:false,env:{NO_PROXY:'localhost,127.0.0.1',no_proxy:'localhost,127.0.0.1'}}});
