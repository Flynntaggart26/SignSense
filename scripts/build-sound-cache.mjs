import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const root = 'dist';
async function walk(dir) {
  const out=[];
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    const path=join(dir,entry.name);
    if(entry.isDirectory()) out.push(...await walk(path)); else out.push(path);
  }
  return out;
}
const files=(await walk(root)).map(p=>relative(root,p).split(sep).join('/')).filter(p=>!['sound-sw.js','sound-cache.json'].includes(p));
const records=[];
for(const file of files){const bytes=await readFile(join(root,file));records.push({path:file,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
const version=createHash('sha256').update(JSON.stringify(records)).digest('hex').slice(0,16);
await writeFile(join(root,'sound-cache.json'),JSON.stringify({version,files},null,2));
const list=JSON.stringify(records);
const sw=`const VERSION=${JSON.stringify(version)};const CACHE='signsense-sound-'+VERSION;const ASSETS=${list};
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{for(const asset of ASSETS){const response=await fetch(new URL(asset.path,self.registration.scope),{cache:'reload'});if(!response.ok)throw Error('asset');const bytes=await response.clone().arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(bytes.byteLength!==asset.size||hash!==asset.sha256)throw Error('integrity');await cache.put(new URL(asset.path,self.registration.scope),response)}await self.skipWaiting()}catch(error){await caches.delete(CACHE);throw error}})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('signsense-sound-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method!=='GET'||r.headers.has('range'))return;const url=new URL(r.url);if(url.origin!==location.origin)return;const asset=ASSETS.find(a=>new URL(a.path,self.registration.scope).pathname===url.pathname);if(r.mode==='navigate'){event.respondWith(caches.open(CACHE).then(c=>c.match(new URL('index.html',self.registration.scope)).then(hit=>hit||fetch(r))));return}if(!asset)return;event.respondWith(caches.open(CACHE).then(c=>c.match(new URL(asset.path,self.registration.scope)).then(hit=>hit||fetch(r))))});`;
await writeFile(join(root,'sound-sw.js'),sw);
