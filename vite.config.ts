import { defineConfig } from 'vite';
const env=(globalThis as {process?:{env?:Record<string,string|undefined>}}).process?.env??{};
export default defineConfig({base:env.APP_BASE??'./',worker:{format:'es'},server:{watch:{ignored:['**/.git/**','**/node_modules/**','**/dist/**','**/artifacts/**','**/.superpowers/**','**/.venv/**','**/.venv-sound/**','**/test-results/**','**/playwright-report/**']}}});
