import {describe,expect,it} from 'vitest';
import {SKIPPED_VERSION_KEY,isTauriRuntime,isVersionSkipped,markVersionSkipped,parseUpdateResult} from '../src/updater';

describe('Tauri v2 runtime detection',()=>{
  it('detects the window.isTauri marker',()=>{
    expect(isTauriRuntime({isTauri:true})).toBe(true);
    expect(isTauriRuntime({isTauri:false,__TAURI_INTERNALS__:{}})).toBe(false);
  });
  it('falls back to __TAURI_INTERNALS__',()=>{
    expect(isTauriRuntime({__TAURI_INTERNALS__:{}})).toBe(true);
    expect(isTauriRuntime({})).toBe(false);
    expect(isTauriRuntime(undefined)).toBe(false);
    expect(isTauriRuntime(globalThis)).toBe(false);
  });
});

describe('skipped update version',()=>{
  const store=()=>{
    const map=new Map<string,string>();
    return {
      getItem:(key:string)=>map.get(key)??null,
      setItem:(key:string,value:string)=>{map.set(key,value);},
      map,
    };
  };
  it('remembers the skipped version',()=>{
    const storage=store();
    expect(isVersionSkipped('1.2.0',storage)).toBe(false);
    markVersionSkipped('1.2.0',storage);
    expect(storage.map.get(SKIPPED_VERSION_KEY)).toBe('1.2.0');
    expect(isVersionSkipped('1.2.0',storage)).toBe(true);
    expect(isVersionSkipped('1.3.0',storage)).toBe(false);
    markVersionSkipped('1.3.0',storage);
    expect(isVersionSkipped('1.2.0',storage)).toBe(false);
    expect(isVersionSkipped('1.3.0',storage)).toBe(true);
  });
  it('survives storage failures and ignores empty versions',()=>{
    const broken={getItem:()=>{throw new Error('blocked')},setItem:()=>{throw new Error('blocked')}};
    expect(isVersionSkipped('1.0.0',broken)).toBe(false);
    expect(()=>markVersionSkipped('1.0.0',broken)).not.toThrow();
    markVersionSkipped('',store());
    expect(isVersionSkipped('',store())).toBe(false);
  });
});

describe('update check result parsing',()=>{
  it('parses version and body, including pipes in the body',()=>{
    expect(parseUpdateResult('UPDATE_AVAILABLE|1.2.3|notes | with | pipes')).toEqual({version:'1.2.3',body:'notes | with | pipes'});
    expect(parseUpdateResult('UPDATE_AVAILABLE|1.2.3')).toEqual({version:'1.2.3',body:''});
  });
  it('ignores up-to-date and malformed results',()=>{
    expect(parseUpdateResult('UP_TO_DATE')).toBeNull();
    expect(parseUpdateResult('UPDATE_AVAILABLE|')).toBeNull();
    expect(parseUpdateResult('')).toBeNull();
  });
});
