import {defineConfig, devices} from '@playwright/test';

const portValue=process.env.PROD_PORT??'4174';
if(!/^\d+$/.test(portValue)||Number(portValue)<1||Number(portValue)>65535){
  throw new Error('PROD_PORT must be an integer from 1 to 65535');
}
const port=Number(portValue);
const baseURL=`http://127.0.0.1:${port}/`;

// Production smoke tests run against the built `dist/` output, not the Vite dev server.
// Run `npm run build` first, or use `npm run test:production` which does both.
export default defineConfig({
  testDir:'./tests-production',
  testMatch:'**/*.spec.ts',
  outputDir:'test-results/production',
  workers:1,
  fullyParallel:false,
  timeout:90_000,
  expect:{timeout:10_000},
  use:{
    ...devices['Desktop Chrome'],
    baseURL,
    launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']},
  },
  webServer:{
    command:`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url:baseURL,
    reuseExistingServer:false,
    timeout:120_000,
    env:{NO_PROXY:'localhost,127.0.0.1',no_proxy:'localhost,127.0.0.1'},
  },
});
