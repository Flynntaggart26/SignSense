// Copies the Tesseract.js worker and WASM core into public/ocr/, and downloads
// the fast English/Turkish language data. Everything is served from this app's
// own origin so OCR stays local and never calls a CDN.
import {cp, mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url);
const target=new URL('public/ocr/',root);
await mkdir(new URL('core/',target),{recursive:true});
await mkdir(new URL('tessdata/',target),{recursive:true});

await cp(new URL('node_modules/tesseract.js/dist/worker.min.js',root),new URL('worker.min.js',target));

const cores=['tesseract-core-lstm','tesseract-core-simd-lstm','tesseract-core-relaxedsimd-lstm'];
for(const core of cores){
  for(const suffix of ['.wasm.js','.wasm']){
    await cp(new URL(`node_modules/tesseract.js-core/${core}${suffix}`,root),new URL(`core/${core}${suffix}`,target));
  }
}

const languages=[
  {code:'eng',url:'https://tessdata.projectnaptha.com/4.0.0_fast/eng.traineddata.gz'},
  {code:'tur',url:'https://tessdata.projectnaptha.com/4.0.0_fast/tur.traineddata.gz'},
];
const hashes=[];
async function existsWithBytes(url,minBytes){
  try{const info=await stat(url);return info.size>=minBytes}catch{return false}
}
for(const lang of languages){
  const dest=new URL(`tessdata/${lang.code}.traineddata.gz`,target);
  if(!await existsWithBytes(dest,500000)){
    const response=await fetch(lang.url);
    if(!response.ok)throw new Error(`Tesseract language download failed: ${lang.url} (${response.status})`);
    const bytes=Buffer.from(await response.arrayBuffer());
    await writeFile(dest,bytes);
    console.log(`Downloaded ${lang.code}.traineddata.gz (${(bytes.length/1024).toFixed(0)} KB)`);
  }
  const bytes=await readFile(dest);
  hashes.push(`${lang.code}.traineddata.gz SHA-256: ${createHash('sha256').update(bytes).digest('hex')}\nSource: ${lang.url}`);
}

await writeFile(new URL('NOTICE.md',target),`Tesseract.js worker and tesseract.js-core WASM files
Copied from tesseract.js 7.0.0 / tesseract.js-core (Apache-2.0).
Source: https://github.com/naptha/tesseract.js

Tesseract language data (tessdata_fast 4.0.0)
License: Apache-2.0 (https://github.com/tesseract-ocr/tessdata_fast)
${hashes.join('\n')}
`);
console.log('OCR assets prepared in public/ocr/');
