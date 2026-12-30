import {existsSync} from 'node:fs';
import {readdir,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

export async function collectSizeReport(distDir=resolve('dist')) {
  if(!existsSync(join(distDir,'index.html')))throw new Error(`Build output not found at ${distDir}. Run vite build first.`);
  const entries=[];
  const add=async(relative)=>{
    const content=await readFile(join(distDir,...relative.split('/')));
    entries.push({file:relative,rawBytes:content.length,gzipBytes:gzipSync(content,{level:9}).length});
  };
  const assetsDir=join(distDir,'assets');
  if(existsSync(assetsDir)){
    for(const entry of await readdir(assetsDir,{withFileTypes:true})) {
      if(entry.isFile())await add(`assets/${entry.name}`);
    }
  }
  for(const file of ['index.html','sw.js']) {
    if(existsSync(join(distDir,file)))await add(file);
  }
  entries.sort((a,b)=>b.rawBytes-a.rawBytes||a.file.localeCompare(b.file));
  return entries;
}

const formatBytes=(bytes)=>bytes>=1024*1024?`${(bytes/1024/1024).toFixed(2)} MiB`:`${(bytes/1024).toFixed(1)} KiB`;
const pad=(value,width)=>String(value).padStart(width);

export function formatSizeReport(entries) {
  const rawTotal=entries.reduce((sum,entry)=>sum+entry.rawBytes,0);
  const gzipTotal=entries.reduce((sum,entry)=>sum+entry.gzipBytes,0);
  const width=Math.max(4,...entries.map(entry=>entry.file.length));
  const lines=[
    'Build size report (assets, index.html, sw.js)',
    `${'File'.padEnd(width)}  ${pad('Raw',11)}  ${pad('Gzip',11)}`,
    ...entries.map(entry=>`${entry.file.padEnd(width)}  ${pad(formatBytes(entry.rawBytes),11)}  ${pad(formatBytes(entry.gzipBytes),11)}`),
    `${'Total'.padEnd(width)}  ${pad(formatBytes(rawTotal),11)}  ${pad(formatBytes(gzipTotal),11)}`,
  ];
  return lines.join('\n');
}

if(process.argv[1]&&resolve(fileURLToPath(import.meta.url))===resolve(process.argv[1])){
  const entries=await collectSizeReport(resolve(process.argv[2]??'dist'));
  console.log(formatSizeReport(entries));
}
