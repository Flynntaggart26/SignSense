import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe,expect,it} from 'vitest';

const read=(file:string)=>readFileSync(resolve(process.cwd(),file),'utf8');

function parseCsp(value:string):Map<string,string[]>{
  const map=new Map<string,string[]>();
  for(const part of value.split(';')){
    const tokens=part.trim().split(/\s+/).filter(Boolean);
    if(!tokens.length)continue;
    map.set(tokens[0].toLowerCase(),tokens.slice(1));
  }
  return map;
}

function desmosInlineScriptHash():string{
  const source=read('src/graph/graphVoice.ts');
  const match=source.match(/<script>([\s\S]*?)<\/script>/);
  if(!match)throw new Error('Desmos inline script not found');
  const content=match[1].replace(/\r\n?/g,'\n');
  return `'sha256-${createHash('sha256').update(content,'utf8').digest('base64')}'`;
}

const vercel=JSON.parse(read('vercel.json')) as {headers:Array<{source:string;headers:Array<{key:string;value:string}>}>};
const tauri=JSON.parse(read('src-tauri/tauri.conf.json')) as {
  app:{security:{csp:string|null;devCsp?:string|null}};
  bundle:{targets:string;createUpdaterArtifacts?:boolean};
  plugins:{updater:Record<string,unknown> & {pubkey:string;endpoints:string[]}};
};

const header=(name:string)=>vercel.headers[0].headers.find(h=>h.key===name)?.value;
const webCsp=header('Content-Security-Policy')!;

describe('Vercel security headers',()=>{
  it('sets baseline security headers on every path',()=>{
    expect(vercel.headers[0].source).toBe('/(.*)');
    expect(header('X-Content-Type-Options')).toBe('nosniff');
    expect(header('X-Frame-Options')).toBe('DENY');
    expect(header('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(header('Permissions-Policy')).toContain('camera=(self)');
    expect(header('Strict-Transport-Security')).toContain('max-age=');
  });

  it('locks down CSP while keeping WASM, workers, blobs and Desmos',()=>{
    const csp=parseCsp(webCsp);
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('script-src')).toContain("'self'");
    expect(csp.get('script-src')).toContain("'wasm-unsafe-eval'");
    expect(csp.get('script-src')).not.toContain("'unsafe-eval'");
    expect(csp.get('script-src')).not.toContain("'unsafe-inline'");
    expect(csp.get('worker-src')).toEqual(["'self'","blob:"]);
    expect(csp.get('style-src')).toContain("'unsafe-inline'");
    expect(csp.get('img-src')).toEqual(expect.arrayContaining(['data:','blob:']));
    expect(csp.get('media-src')).toEqual(expect.arrayContaining(['blob:','data:']));
    const connect=csp.get('connect-src')??[];
    expect(connect).toEqual(expect.arrayContaining([
      "'self'",
      'blob:',
      'https://huggingface.co',
      'https://*.huggingface.co',
      'https://*.hf.co',
      'https://cas-bridge.xethub.hf.co',
    ]));
    expect(csp.get('script-src')).toContain(desmosInlineScriptHash());
  });
});

describe('Tauri config',()=>{
  it('injects the same CSP instead of csp: null',()=>{
    expect(tauri.app.security.csp).toBeTypeOf('string');
    const csp=parseCsp(tauri.app.security.csp!);
    expect(csp.get('worker-src')).toEqual(["'self'","blob:"]);
    expect(csp.get('script-src')).toContain("'wasm-unsafe-eval'");
    expect(csp.get('script-src')).toContain(desmosInlineScriptHash());
    expect(csp.get('connect-src')).toEqual(expect.arrayContaining([
      'ipc:',
      'http://ipc.localhost',
      'https://huggingface.co',
      'https://*.huggingface.co',
      'https://*.hf.co',
      'https://cas-bridge.xethub.hf.co',
    ]));
    expect(parseCsp(tauri.app.security.devCsp!).get('connect-src')).toContain('ws://localhost:*');
  });

  it('uses a v2 updater configuration with latest.json and updater artifacts',()=>{
    expect(tauri.bundle.createUpdaterArtifacts).toBe(true);
    expect(tauri.plugins.updater.pubkey).toMatch(/\S+/);
    expect(tauri.plugins.updater.endpoints).toEqual([
      'https://github.com/Flynntaggart26/SignSense/releases/latest/download/latest.json',
    ]);
    for(const legacy of ['active','dialog','timeout','version']){
      expect(tauri.plugins.updater).not.toHaveProperty(legacy);
    }
  });
});
