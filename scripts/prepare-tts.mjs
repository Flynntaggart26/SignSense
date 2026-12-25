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

const remoteVoices=[
  ['Fettah','Turkish (tr_TR)','CC0'],
  ['Bryce','English (en_US)','public domain'],
  ['LJ Speech','English (en_US)','public domain'],
  ['Kristin','English (en_US)','public domain'],
  ['Joe','English (en_US)','CC0'],
  ['Kathleen','English (en_US)','CC0'],
  ['Cori','English (en_GB)','public domain'],
  ['Thorsten','German (de_DE)','CC0'],
  ['Kerstin','German (de_DE)','CC0'],
  ['DaveFX','Spanish (es_ES)','CC0'],
  ['ALD','Spanish (es_MX)','Unlicense (public domain)'],
  ['Carlfm','Spanish (es_ES)','public domain'],
  ['Gilles','French (fr_FR)','CC0'],
  ['Faber','Portuguese (pt_BR)','CC0'],
  ['Denis','Russian (ru_RU)','CC0'],
  ['Dmitri','Russian (ru_RU)','CC0'],
  ['Ukrainian TTS','Ukrainian (uk_UA)','CC0'],
  ['Gosia','Polish (pl_PL)','CC0'],
  ['Darkman','Polish (pl_PL)','CC0'],
  ['Nathalie','Dutch (nl_BE)','CC0'],
  ['Jirka','Czech (cs_CZ)','CC0'],
  ['Lili','Slovak (sk_SK)','CC0'],
  ['Anna','Hungarian (hu_HU)','CC0'],
  ['Imre','Hungarian (hu_HU)','CC0'],
  ['NST','Swedish (sv_SE)','CC0'],
  ['Talesyntese','Norwegian (no_NO)','CC0'],
  ['Talesyntese','Danish (da_DK)','CC0'],
  ['Harri','Finnish (fi_FI)','CC0'],
  ['Mihai','Romanian (ro_RO)','CC0'],
  ['Rapunzelina','Greek (el_GR)','CC0'],
];
await writeFile(new URL('NOTICE.md',target),`# Local neural voices

The files in this directory provide optional on-device neural speech synthesis (Piper).

- \`ort-wasm-simd.wasm\`, \`ort-wasm-simd-threaded.wasm\` and \`ort-wasm.wasm\` are copied from onnxruntime-web 1.18.0 (MIT License, Microsoft).
- \`piper_phonemize.wasm\`, \`piper_phonemize.data\` and \`piper_phonemize.js\` are copied from @diffusionstudio/piper-wasm 1.0.0 (MIT License), a WebAssembly build of Rhasspy Piper.
- \`voices/tr_TR-fahrettin-medium.onnx\` and its config are from https://huggingface.co/diffusionstudio/piper-voices (voice: fahrettin, CC0 dataset from NabuCasa/voice-datasets; trained by the Piper community).
- Additional voices are downloaded on first use from https://huggingface.co/diffusionstudio/piper-voices and cached in the browser:
${remoteVoices.map(([name,language,license])=>`  - ${name}: ${language}, ${license}`).join('\n')}

SHA-256 of bundled voices:
${Object.entries(hashes).map(([name,hash])=>`- ${name}.onnx: ${hash}`).join('\n')}
`);
console.log('TTS assets are ready in public/tts/');
