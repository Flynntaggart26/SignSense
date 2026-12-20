import type {Bounds,Plot,Source} from './types';

const STARTUP_TIMEOUT_MS=15000;
const COMPUTE_TIMEOUT_MS=2000;

export function createAnalyzer():{run:(s:Source,b:Bounds)=>Promise<Plot>;cancel:()=>void} {
 let worker:Worker|null=null, timer:ReturnType<typeof setTimeout>|null=null, rejectPending:((reason:Error)=>void)|null=null, id=0;
 const clearTimer=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
 const stopWorker=()=>{if(worker){worker.terminate();worker=null;}};
 const cancel=()=>{clearTimer();stopWorker();const reject=rejectPending;rejectPending=null;reject?.(new DOMException('Analysis cancelled','AbortError'));};
 return {run(s,b){cancel();const request=++id;return new Promise((resolve,reject)=>{
  rejectPending=reject;
  const fail=(error:Error)=>{clearTimer();stopWorker();rejectPending=null;reject(error);};
  try{worker=new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'});}catch(error){rejectPending=null;reject(error instanceof Error?error:new Error(String(error)));return;}
  const active=worker;
  timer=setTimeout(()=>{if(worker===active)fail(new Error('Analysis worker startup timed out'));},STARTUP_TIMEOUT_MS);
  active.onmessage=(event:MessageEvent)=>{
   if(worker!==active)return;
   if(event.data.ready){clearTimer();timer=setTimeout(()=>{if(worker===active)fail(new Error('Analysis timed out'));},COMPUTE_TIMEOUT_MS);active.postMessage({id:request,source:s,bounds:b});return;}
   if(event.data.id!==request)return;
   clearTimer();worker=null;active.terminate();rejectPending=null;
   if(event.data.error)reject(new Error(event.data.error));else resolve(event.data.plot);
  };
  active.onerror=()=>{if(worker===active)fail(new Error('Analysis worker failed'));};
 });},cancel};
}
