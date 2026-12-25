import {cp, mkdir, readFile, writeFile, stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url);
const target=new URL('public/tts/',root);
await mkdir(new URL('voices/',target),{recursive:true});

const copies=[
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd.wasm','ort-wasm-simd.wasm'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm','ort-wasm-simd-threaded.wasm'],
  ['node_modules/onnxruntime-web/dist/ort-wasm.wasm','ort-wasm.wasm'],
  ['node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.wasm','piper_phonemize.wasm'],
  ['node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.data','piper_phonemize.data'],
];
for(const [from,to] of copies){
  await cp(new URL(from,root),new URL(to,target));
}
const phonemizeSource=await readFile(new URL('node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.js',root),'utf8');
await writeFile(new URL('piper_phonemize.js',target),`${phonemizeSource}\nexport default createPiperPhonemize;\n`);

const voices=[
  {file:'tr/tr_TR/fahrettin/medium/tr_TR-fahrettin-medium',name:'tr_TR-fahrettin-medium'},
];
const hashes={};
async function existsWithSize(url,size){
  try{const info=await stat(url);return info.size>0&&(!size||info.size===size)}catch{return false}
}
for(const voice of voices){
  const base=`https://huggingface.co/diffusionstudio/piper-voices/resolve/main/${voice.file}`;
  for(const suffix of ['.onnx.json','.onnx']){
    const dest=new URL(`voices/${voice.name}${suffix}`,target);
    if(suffix==='.onnx'&&await existsWithSize(dest,60000000))continue;
    const response=await fetch(base+suffix);
    if(!response.ok)throw new Error(`Voice download failed: ${base+suffix} (${response.status})`);
    const bytes=Buffer.from(await response.arrayBuffer());
    await writeFile(dest,bytes);
    console.log(`Downloaded ${voice.name}${suffix} (${(bytes.length/1024/1024).toFixed(1)} MB)`);
  }
  const model=await readFile(new URL(`voices/${voice.name}.onnx`,target));
  hashes[voice.name]=createHash('sha256').update(model).digest('hex');
}

await writeFile(new URL('NOTICE.md',target),`# Local neural voices

The files in this directory provide optional on-device neural speech synthesis (Piper).

- \`ort-wasm-simd.wasm\`, \`ort-wasm-simd-threaded.wasm\` and \`ort-wasm.wasm\` are copied from onnxruntime-web 1.18.0 (MIT License, Microsoft).
- \`piper_phonemize.wasm\`, \`piper_phonemize.data\` and \`piper_phonemize.js\` are copied from @diffusionstudio/piper-wasm 1.0.0 (MIT License), a WebAssembly build of Rhasspy Piper.
- \`voices/tr_TR-fahrettin-medium.onnx\` and its config are from https://huggingface.co/diffusionstudio/piper-voices (voice: fahrettin, CC0 dataset from NabuCasa/voice-datasets; trained by the Piper community).
- Additional voices are downloaded on first use from https://huggingface.co/diffusionstudio/piper-voices and cached in the browser: fettah (Turkish, CC0) and bryce (English, public domain).

SHA-256 of bundled voices:
${Object.entries(hashes).map(([name,hash])=>`- ${name}.onnx: ${hash}`).join('\n')}
`);
console.log('TTS assets are ready in public/tts/');
