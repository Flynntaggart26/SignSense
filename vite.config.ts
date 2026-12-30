import { defineConfig } from 'vite';
const env=(globalThis as {process?:{env?:Record<string,string|undefined>}}).process?.env??{};
export default defineConfig({
  base:env.APP_BASE??'./',
  worker:{format:'es'},
  // Pre-bundle the on-demand OCR/STT libraries so the first click never makes
  // Vite discover a new dependency and force a page reload.
  optimizeDeps:{include:['@huggingface/transformers','onnxruntime-web/wasm','tesseract.js']},
  server:{watch:{ignored:['**/.git/**','**/node_modules/**','**/dist/**','**/artifacts/**','**/.superpowers/**','**/.venv/**','**/.venv-sound/**','**/test-results/**','**/playwright-report/**']}}
});
