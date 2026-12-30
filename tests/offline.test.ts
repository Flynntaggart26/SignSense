// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createOfflineButton,watchOfflineRegistration} from '../src/offline';
import {setUiLang} from '../src/ui/strings';
import {buildServiceWorker,collectPrecache} from '../scripts/build-sw.mjs';

class FakeTarget extends EventTarget {
  waiting: any = null;
  installing: any = null;
  controller: any = {id:'old'};
  constructor(){ super(); }
}

const worker=()=>{
  const target=new EventTarget();
  return Object.assign(target,{state:'installed',messages:[] as unknown[],postMessage(message:unknown){this.messages.push(message);}});
};

describe('offline update prompt',()=>{
  it('creates a hidden localized button that follows interface language changes',()=>{
    const app=document.createElement('div');
    app.innerHTML='<header class="topbar"></header>';
    const button=createOfflineButton(app);
    expect(button.hidden).toBe(true);
    expect(button.textContent).toBe('Update ready – Reload');
    expect(app.querySelector('.topbar #offline-update')).toBe(button);
    setUiLang('tr');
    try{ expect(button.textContent).toBe('Güncelleme hazır – Yenile'); }
    finally{ setUiLang('en'); }
    expect(button.textContent).toBe('Update ready – Reload');
  });

  it('shows the button for a waiting worker, asks it to skip waiting and reloads once',()=>{
    const app=document.createElement('div');
    const button=createOfflineButton(app);
    const registration=new FakeTarget() as FakeTarget & EventTarget;
    const serviceWorker=new FakeTarget();
    const waiting=worker();
    registration.waiting=waiting;
    let reloads=0;
    watchOfflineRegistration(button,registration as any,serviceWorker as any,()=>reloads++);
    expect(button.hidden).toBe(false);
    button.click();
    expect(waiting.messages).toEqual([{type:'SKIP_WAITING'}]);
    // After accepting, the first controller change reloads exactly once.
    serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reloads).toBe(1);
    serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reloads).toBe(1);
    serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reloads).toBe(1);
  });

  it('shows the prompt when an installing worker finishes and the page is already controlled',()=>{
    const app=document.createElement('div');
    const button=createOfflineButton(app);
    const registration=new FakeTarget();
    const serviceWorker=new FakeTarget();
    const installing=worker();
    installing.state='installing';
    registration.installing=installing;
    watchOfflineRegistration(button,registration as any,serviceWorker as any,()=>{});
    expect(button.hidden).toBe(true);
    installing.state='installed';
    installing.dispatchEvent(new Event('statechange'));
    expect(button.hidden).toBe(false);
  });
});

describe('service worker build',()=>{
  it('precaches only the app shell, demo and icons but not large on-demand models',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'signsense-sw-'));
    await mkdir(join(dir,'assets'),{recursive:true});
    await mkdir(join(dir,'demo'),{recursive:true});
    await mkdir(join(dir,'icons'),{recursive:true});
    await mkdir(join(dir,'tts','voices'),{recursive:true});
    await mkdir(join(dir,'vision'),{recursive:true});
    await writeFile(join(dir,'index.html'),'<!doctype html><title>x</title>');
    await writeFile(join(dir,'manifest.webmanifest'),'{}');
    await writeFile(join(dir,'assets','index-abc.js'),'console.log(1)');
    await writeFile(join(dir,'demo','notes.pdf'),'pdf');
    await writeFile(join(dir,'icons','icon-192.png'),'png');
    await writeFile(join(dir,'tts','voices','model.onnx'),'big');
    await writeFile(join(dir,'vision','hand_landmarker.task'),'big');
    const entries=await collectPrecache(dir);
    expect(entries).toEqual(expect.arrayContaining(['./','./index.html','./manifest.webmanifest','./assets/index-abc.js','./demo/notes.pdf','./icons/icon-192.png']));
    expect(entries.some(entry=>entry.includes('tts/')||entry.includes('vision/'))).toBe(false);
    const {version}=await buildServiceWorker(dir);
    const sw=await readFile(join(dir,'sw.js'),'utf8');
    expect(version).toMatch(/^[0-9a-f]{16}$/);
    expect(sw).toContain(`const VERSION=${JSON.stringify(version)}`);
    expect(sw).toContain(`signsense-shell-`);
    expect(sw).toContain("event.data.type==='SKIP_WAITING'");
    expect(sw).toContain('url.origin!==self.location.origin');
    expect(sw).toContain("path.startsWith('assets/')");
    expect(sw).toContain('isPrecached(url)||isHashedAsset(url)');
    expect(sw).toContain('cache.match(request,{ignoreVary:true})');
    expect(sw).toContain('withRange');
    expect(sw).toContain('Content-Range');
    expect(sw).toContain('status:206');
    expect(sw).toContain("path.startsWith('tts/')||path.startsWith('vision/')");
    expect(entries).not.toContain('./model.json');
    await writeFile(join(dir,'model.json'),'{}');
    expect(await collectPrecache(dir)).toContain('./model.json');
    expect(sw).toContain('signsense-shell-');
    // Rebuilding with different content changes the version and therefore the cache name.
    await writeFile(join(dir,'assets','index-abc.js'),'console.log(2)');
    const second=await buildServiceWorker(dir);
    expect(second.version).not.toBe(version);
  });
});
