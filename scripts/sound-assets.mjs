import {createHash} from 'node:crypto';
import {copyFile,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'public','sound');
const ort=path.join(root,'node_modules','onnxruntime-web','dist');
const wasmName='ort-wasm-simd-threaded.wasm';
const copyAssets=[
  [path.join(ort,wasmName),path.join(out,wasmName)]
];
for(const [from,to] of copyAssets)await copyFile(from,to);
const classMap=(await readFile(path.join(root,'tools','sound','yamnet_class_map.csv'),'utf8')).replace(/\r\n/g,'\n');
await writeFile(path.join(out,'yamnet_class_map.csv'),classMap,'utf8');
const asset=async name=>{
  const bytes=await readFile(path.join(out,name));
  return {path:name,size:bytes.byteLength,sha256:createHash('sha256').update(bytes).digest('hex')};
};
const manifest={version:1,inputs:{name:'pcm',shape:[1,15600]},outputs:{scores:'scores',embedding:'embedding'},assets:{
  model:await asset('yamnet.onnx'),classMap:await asset('yamnet_class_map.csv'),wasm:await asset(wasmName)
}};
await writeFile(path.join(out,'manifest.json'),`${JSON.stringify(manifest,null,2)}\n`);
console.log(`Prepared local YAMNet assets (${manifest.assets.model.size} byte model).`);
