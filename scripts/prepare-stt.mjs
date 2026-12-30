// Copies onnxruntime-web WASM files and downloads the quantized multilingual
// Whisper tiny model used for on-device video transcription. Assets are served
// from public/stt/ so transcription never sends audio to a remote service.
import {cp, mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url);
const target=new URL('public/stt/',root);
const modelDir=new URL('whisper-tiny/',target);
await mkdir(new URL('onnx/',modelDir),{recursive:true});

const wasm=[
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.mjs'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm','ort-wasm-simd-threaded.asyncify.wasm'],
];
for(const [source,file] of wasm){
  await cp(new URL(source,root),new URL(file,target));
}

const base='https://huggingface.co/Xenova/whisper-tiny/resolve/main/';
const files=[
  ['config.json',1000],
  ['generation_config.json',1000],
  ['preprocessor_config.json',200],
  ['tokenizer.json',1000000],
  ['tokenizer_config.json',10000],
  ['added_tokens.json',500],
  ['special_tokens_map.json',500],
  ['vocab.json',100000],
  ['merges.txt',100000],
  ['normalizer.json',1000],
  ['onnx/encoder_model_quantized.onnx',5000000],
  ['onnx/decoder_model_merged_quantized.onnx',20000000],
];

async function existsWithBytes(url,minBytes){
  try{const info=await stat(url);return info.size>=minBytes}catch{return false}
}
const hashes=[];
for(const [name,minBytes] of files){
  const dest=new URL(name,modelDir);
  if(!await existsWithBytes(dest,minBytes)){
    const response=await fetch(base+name);
    if(!response.ok)throw new Error(`Whisper asset download failed: ${base+name} (${response.status})`);
    const bytes=Buffer.from(await response.arrayBuffer());
    await writeFile(dest,bytes);
    console.log(`Downloaded ${name} (${(bytes.length/1024/1024).toFixed(1)} MB)`);
  }
  if(name.endsWith('.onnx')){
    const bytes=await readFile(dest);
    hashes.push(`${name} SHA-256: ${createHash('sha256').update(bytes).digest('hex')}`);
  }
}

await writeFile(new URL('NOTICE.md',target),`On-device speech recognition assets

Whisper tiny (multilingual) ONNX conversion: Xenova/whisper-tiny
Source: https://huggingface.co/Xenova/whisper-tiny
Model: OpenAI Whisper (MIT license), converted to ONNX by Xenova.

onnxruntime-web WASM files are copied from onnxruntime-web 1.31.1 (MIT License, Microsoft).

${hashes.join('\n')}
`);
console.log('STT assets prepared in public/stt/');
