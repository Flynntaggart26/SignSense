import {defineConfig,devices} from '@playwright/test';
const base=process.env.SOUND_BASE;
const url=base?new URL(base):undefined;
const port=url?Number(url.port|| (url.protocol==='https:'?'443':'80')):0;
if(base&&(!url||url.hostname!=='127.0.0.1'||!Number.isSafeInteger(port)||port<1||port>65535))throw new Error('SOUND_BASE must be an explicit http://127.0.0.1:<port>/ preview URL.');
export default defineConfig({testDir:'./tests',testMatch:['**/sound-*.spec.ts','**/graph-offline.spec.ts'],testIgnore:['**/sound-model.spec.ts','**/sound-store.spec.ts'],workers:1,use:{...devices['Desktop Chrome'],baseURL:base,launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}},...(base?{webServer:{command:`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,url:base,reuseExistingServer:false,timeout:30000}}:{})});
