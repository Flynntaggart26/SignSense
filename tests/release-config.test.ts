import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe,expect,it} from 'vitest';

const read=(file:string)=>readFileSync(resolve(process.cwd(),file),'utf8');

describe('release configuration',()=>{
  it('keeps the npm, Tauri and Cargo versions in sync',()=>{
    const npm=JSON.parse(read('package.json')) as {version:string};
    const tauri=JSON.parse(read('src-tauri/tauri.conf.json')) as {version:string};
    const cargo=read('src-tauri/Cargo.toml').match(/^\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m)?.[1];
    const lock=read('src-tauri/Cargo.lock').match(/^name = "app"\nversion = "([^"]+)"/m)?.[1];
    expect(tauri.version).toBe(npm.version);
    expect(cargo).toBe(npm.version);
    expect(lock).toBe(npm.version);
  });

  it('builds an NSIS .exe installer for Windows',()=>{
    const tauri=JSON.parse(read('src-tauri/tauri.conf.json')) as {bundle:{targets:string|string[]}};
    const targets=Array.isArray(tauri.bundle.targets)?tauri.bundle.targets:[tauri.bundle.targets];
    expect(targets).toContain('nsis');
  });
});
