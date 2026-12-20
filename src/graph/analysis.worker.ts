import {analyze} from './mathAnalyzer';
import type {Bounds,Source} from './types';

// The module worker signals readiness after its imports (including mathjs) load.
self.postMessage({ready:true});

self.onmessage=(event:MessageEvent<{id:number;source:Source;bounds:Bounds}>)=>{
 const {id,source,bounds}=event.data;
 try { self.postMessage({id,plot:analyze(source,bounds)}); }
 catch(error){self.postMessage({id,error:error instanceof Error?error.message:'Analysis failed'});}
};
