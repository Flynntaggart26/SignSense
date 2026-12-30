import {existsSync} from 'node:fs';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe,expect,it} from 'vitest';
import {collectPrecache} from '../scripts/build-sw.mjs';
import {collectSizeReport,formatSizeReport} from '../scripts/size-report.mjs';
import {isUnusedRuntimeAsset,trimUnusedRuntimeAssets} from '../scripts/trim-assets.mjs';

describe('production build assets',()=>{
  it('removes only the unused hashed onnxruntime assets',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'signsense-assets-'));
    try{
      await mkdir(join(dir,'assets'),{recursive:true});
      await mkdir(join(dir,'tts'),{recursive:true});
      await mkdir(join(dir,'stt'),{recursive:true});
      await writeFile(join(dir,'assets','ort-wasm-simd-threaded-abc.wasm'),'unused-tts-wasm');
      await writeFile(join(dir,'assets','ort-wasm-simd-threaded-asyncify-def.mjs'),'unused-stt-mjs');
      await writeFile(join(dir,'assets','ort-wasm-simd-threaded-asyncify-ghi.wasm'),'unused-stt-wasm');
      await writeFile(join(dir,'assets','GraphModePanel-lazy.js'),'graph');
      await writeFile(join(dir,'assets','graph-lazy.css'),'css');
      await writeFile(join(dir,'tts','ort-wasm-simd-threaded.wasm'),'tts-runtime');
      await writeFile(join(dir,'stt','ort-wasm-simd-threaded.asyncify.wasm'),'stt-runtime');
      expect(isUnusedRuntimeAsset('assets/ort-wasm-simd-threaded-abc.wasm')).toBe(true);
      expect(isUnusedRuntimeAsset('assets\\ort-wasm-simd-threaded-abc.wasm')).toBe(true);
      expect(isUnusedRuntimeAsset('tts/ort-wasm-simd-threaded.wasm')).toBe(false);
      expect(isUnusedRuntimeAsset('assets/GraphModePanel-lazy.js')).toBe(false);
      const removed=await trimUnusedRuntimeAssets(dir);
      expect(removed.map(item=>item.file)).toEqual([
        'assets/ort-wasm-simd-threaded-abc.wasm',
        'assets/ort-wasm-simd-threaded-asyncify-def.mjs',
        'assets/ort-wasm-simd-threaded-asyncify-ghi.wasm',
      ]);
      expect(removed.reduce((sum,item)=>sum+item.bytes,0)).toBeGreaterThan(0);
      expect(existsSync(join(dir,'assets','GraphModePanel-lazy.js'))).toBe(true);
      expect(existsSync(join(dir,'assets','graph-lazy.css'))).toBe(true);
      expect(await readFile(join(dir,'tts','ort-wasm-simd-threaded.wasm'),'utf8')).toBe('tts-runtime');
      expect(await readFile(join(dir,'stt','ort-wasm-simd-threaded.asyncify.wasm'),'utf8')).toBe('stt-runtime');
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('precaches lazy graph chunks for offline use and reports build sizes',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'signsense-size-'));
    try{
      await mkdir(join(dir,'assets'),{recursive:true});
      await mkdir(join(dir,'tts'),{recursive:true});
      await writeFile(join(dir,'index.html'),'<!doctype html><title>SignSense</title>');
      await writeFile(join(dir,'sw.js'),'// service worker');
      await writeFile(join(dir,'assets','index-main.js'),'console.log("main")');
      await writeFile(join(dir,'assets','GraphModePanel-lazy.js'),`export const graph=${'x'.repeat(500)};`);
      await writeFile(join(dir,'assets','graph-lazy.css'),`#graph-panel{color:${'red'.repeat(200)}}`);
      await writeFile(join(dir,'tts','voice.onnx'),'large model');
      const entries=await collectPrecache(dir);
      expect(entries).toEqual(expect.arrayContaining([
        './assets/index-main.js',
        './assets/GraphModePanel-lazy.js',
        './assets/graph-lazy.css',
      ]));
      expect(entries.some(entry=>entry.includes('tts/'))).toBe(false);
      const report=await collectSizeReport(dir);
      expect(report.map(entry=>entry.rawBytes)).toEqual(report.map(entry=>entry.rawBytes).slice().sort((a,b)=>b-a));
      expect(report.some(entry=>entry.file==='assets/GraphModePanel-lazy.js')).toBe(true);
      expect(report.some(entry=>entry.file==='assets/graph-lazy.css')).toBe(true);
      expect(report.some(entry=>entry.file==='sw.js')).toBe(true);
      const text=formatSizeReport(report);
      expect(text).toContain('Build size report');
      expect(text).toContain('assets/GraphModePanel-lazy.js');
      expect(text).toContain('Total');
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });
});
