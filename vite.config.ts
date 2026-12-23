import { defineConfig } from 'vite';
export default defineConfig({base:process.env.APP_BASE??'./',worker:{format:'es'},server:{watch:{ignored:['**/.git/**','**/node_modules/**','**/dist/**','**/artifacts/**','**/.superpowers/**','**/.venv/**','**/.venv-sound/**','**/test-results/**','**/playwright-report/**']}}});
