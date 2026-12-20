import type {Bounds,Plot,Source} from './types';

export function createAnalyzer():{run:(s:Source,b:Bounds)=>Promise<Plot>;cancel:()=>void} {
 let worker:Worker|null=null, timer:ReturnType<typeof setTimeout>|null=null, rejectPending:((reason:Error)=>void)|null=null, id=0;
 const cancel=()=>{if(timer!==null)clearTimeout(timer);timer=null;if(worker){worker.terminate();worker=null;}const reject=rejectPending;rejectPending=null;reject?.(new DOMException('Analysis cancelled','AbortError'));};
 return {run(s,b){cancel();const request=++id;return new Promise((resolve,reject)=>{
  rejectPending=reject;
  try{worker=new Worker(new URL('./analysis.worker.ts',import.meta.url),{type:'module'});}catch(error){rejectPending=null;reject(error);return;}
  const active=worker;timer=setTimeout(()=>{if(worker===active){cancel();reject(new DOMException('Analysis timed out','AbortError'));}},2000);
  active.onmessage=(event:MessageEvent)=>{if(worker!==active||event.data.id!==request)return;clearTimeout(timer!);timer=null;worker=null;active.terminate();rejectPending=null;if(event.data.error)reject(new Error(event.data.error));else resolve(event.data.plot);};
  active.onerror=()=>{if(worker===active){clearTimeout(timer!);timer=null;worker=null;active.terminate();rejectPending=null;reject(new Error('Analysis worker failed'));}};
  active.postMessage({id:request,source:s,bounds:b});
 });},cancel};
}
