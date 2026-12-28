import {describe,it,expect,beforeEach,afterEach} from 'vitest';
import {
  isResumeEnabled,setResumeEnabled,fileKeyFor,savePosition,getPosition,
  forgetPosition,clearAllPositions,resetReadingPositionForTests,
  type ReadingPosition,
} from '../src/reading-position';

// Minimal localStorage shim for jsdom environments without persistence.
const createLocalStorage = () => {
  const store = new Map<string,string>();
  return {
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>{store.set(key,value);},
    removeItem:(key:string)=>{store.delete(key);},
    clear:()=>{store.clear();},
  } as Storage;
};
let _ls:Storage;
beforeEach(()=>{
  _ls = createLocalStorage();
  Object.defineProperty(window,'localStorage',{value:_ls,configurable:true});
  resetReadingPositionForTests();
});
afterEach(()=>{resetReadingPositionForTests();});

describe('reading-position preferences',()=>{
  it('defaults to disabled',()=>{
    expect(isResumeEnabled()).toBe(false);
  });
  it('can be enabled and disabled',()=>{
    setResumeEnabled(true);
    expect(isResumeEnabled()).toBe(true);
    setResumeEnabled(false);
    expect(isResumeEnabled()).toBe(false);
  });
});

describe('fileKeyFor',()=>{
  it('creates a key for a File',()=>{
    const f=new File(['x'],'notes.pdf',{type:'application/pdf',lastModified:1234567890});
    expect(fileKeyFor(f)).toBe('file:notes.pdf|1|1234567890');
  });
  it('creates a key for a URL string',()=>{
    expect(fileKeyFor('./demo/notes.pdf')).toBe('url:./demo/notes.pdf');
  });
});

describe('save/get/forget position',()=>{
  it('round-trips a position',()=>{
    setResumeEnabled(true);
    const key='file:test.pdf|10|1';
    savePosition(key,2,1);
    const pos=getPosition(key);
    expect(pos).toEqual({fileKey:key,page:2,lineIndex:1,updatedAt:expect.any(String)});
  });
  it('returns null when disabled',()=>{
    setResumeEnabled(false);
    const key='file:test.pdf|10|1';
    savePosition(key,2,'2:1:3');
    expect(getPosition(key)).toBeNull();
  });
  it('returns null for unknown key',()=>{
    setResumeEnabled(true);
    expect(getPosition('file:nonexistent.pdf|1|1')).toBeNull();
  });
  it('forget removes the position',()=>{
    setResumeEnabled(true);
    const key='file:test.pdf|10|1';
    savePosition(key,2,'2:1:3');
    expect(getPosition(key)).not.toBeNull();
    forgetPosition(key);
    expect(getPosition(key)).toBeNull();
  });
  it('clearAllPositions removes all',()=>{
    setResumeEnabled(true);
    savePosition('file:a.pdf|1|1',1,'1:1:1');
    savePosition('file:b.pdf|2|2',2,'2:1:1');
    clearAllPositions();
    expect(getPosition('file:a.pdf|1|1')).toBeNull();
    expect(getPosition('file:b.pdf|2|2')).toBeNull();
  });
});

describe('stale position expiry',()=>{
  it('ignores positions older than 90 days',()=>{
    setResumeEnabled(true);
    const key='file:old.pdf|1|1';
    const oldPos:ReadingPosition={fileKey:key,page:1,lineIndex:0,updatedAt:new Date(Date.now()-100*24*60*60*1000).toISOString()};
    const stored:any={};
    stored[key]=oldPos;
    _ls.setItem('signsense:reading-pos',JSON.stringify(stored));
    expect(getPosition(key)).toBeNull();
  });
});
