import { defineConfig } from 'vite';
const env=(globalThis as {process?:{env?:Record<string,string|undefined>}}).process?.env??{};
export default defineConfig({
  base:env.APP_BASE??'./',
  worker:{format:'es'},
  // Pre-bundle on-demand libraries so the first use never makes Vite discover
  // a new dependency and reload every connected page mid-test or mid-session.
  optimizeDeps:{include:['@huggingface/transformers','onnxruntime-web/wasm','tesseract.js','mathjs','pdfjs-dist','@tauri-apps/api/core']},
  server:{watch:{ignored:['**/.git/**','**/node_modules/**','**/dist/**','**/artifacts/**','**/.superpowers/**','**/.venv/**','**/.venv-sound/**','**/test-results/**','**/playwright-report/**']}}
});
