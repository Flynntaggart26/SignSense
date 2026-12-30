import {existsSync} from 'node:fs';
import {readdir,stat,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Vite emits hashed copies of the onnxruntime wasm runtime because the npm
// package references them. The app serves the prepared runtime from tts/ and
// stt/ via wasmPaths, so these hashed copies are never requested at runtime.
export function isUnusedRuntimeAsset(relativePath) {
  return /^assets\/ort-wasm-.*\.(wasm|mjs)$/.test(relativePath.split('\\').join('/'));
}

export async function trimUnusedRuntimeAssets(distDir=resolve('dist')) {
  const assetsDir=join(distDir,'assets');
  if(!existsSync(assetsDir))throw new Error(`Build assets not found at ${assetsDir}. Run vite build first.`);
  const removed=[];
  for(const entry of await readdir(assetsDir,{withFileTypes:true})) {
    if(!entry.isFile())continue;
    const relative=`assets/${entry.name}`;
    if(!isUnusedRuntimeAsset(relative))continue;
    const path=join(assetsDir,entry.name);
    const info=await stat(path);
    await unlink(path);
    removed.push({file:relative,bytes:info.size});
  }
  removed.sort((a,b)=>a.file.localeCompare(b.file));
  return removed;
}

if(process.argv[1]&&resolve(fileURLToPath(import.meta.url))===resolve(process.argv[1])){
  const removed=await trimUnusedRuntimeAssets(resolve(process.argv[2]??'dist'));
  const bytes=removed.reduce((sum,item)=>sum+item.bytes,0);
  console.log(`Removed ${removed.length} unused runtime build asset${removed.length===1?'':'s'} (${(bytes/1024/1024).toFixed(1)} MiB)`);
}
