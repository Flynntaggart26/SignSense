import {openModel} from './model';
import {fit,match,type Trial,type Profile} from './profile';
import {verifyPersonalWindows,type VerificationFrame} from './verify';

type Request={type:'init'|'capture-port'|'verify-port'|'accept'|'cancel';runId:number;trialId?:number;base?:string;port?:MessagePort;kind?:'bell'|'kettle'};
const WINDOW=15600,CAPTURE=48000;
let run=0,model:Awaited<ReturnType<typeof openModel>>|undefined,background:Float32Array|undefined;
let trials:Trial[]=[],profile:Profile|undefined;
const post=(type:string,runId:number,extra:Record<string,unknown>={})=>self.postMessage({type,runId,...extra});
function collect(port:MessagePort,kind:'capture'|'verify',id:number,session:number,personalKind:'bell'|'kettle'='bell'){
 const parts:Float32Array[]=[];let total=0,done=false;let timeout:ReturnType<typeof setTimeout>;
 const cleanup=()=>{if(done)return;done=true;clearTimeout(timeout);port.onmessage=null;port.close();};
 timeout=setTimeout(()=>{cleanup();if(session===run)post('error',session,{error:'No audio arrived during the 3-second capture.'});},4500);
 port.onmessage=event=>{const m=event.data as {type:string;samples?:Float32Array};if(done||session!==run){cleanup();return;}if(m.type!=='pcm'||!(m.samples instanceof Float32Array))return;
  parts.push(m.samples);total+=m.samples.length;port.postMessage({type:'credit'});post('progress',session,{seconds:Math.min(3,Math.floor(total/16000))});
  if(total<CAPTURE)return;post('audio-complete',session);cleanup();void (async()=>{try{const pcm=new Float32Array(CAPTURE);let offset=0;for(const part of parts){const n=Math.min(part.length,CAPTURE-offset);if(n<=0)break;pcm.set(part.subarray(0,n),offset);offset+=n;}parts.length=0;if(session!==run)return;
    const starts=Array.from({length:5},(_,i)=>i*7680);let best:Float32Array|undefined,bestRms=-1;const candidates:Float32Array[]=[];
    for(const start of starts){const window=pcm.slice(start,start+WINDOW);if(window.length!==WINDOW)continue;let energy=0,clip=0;for(const x of window){energy+=x*x;if(Math.abs(x)>=.99)clip++;}const rms=Math.sqrt(energy/WINDOW);if(clip/WINDOW>=.01||(kind!=='capture'&&rms<.003)||(kind==='capture'&&id!==0&&rms<.003))continue;candidates.push(window);if(rms>bestRms){bestRms=rms;best=window;}}
    if(kind==='verify'){if(trials.length!==3||!background)throw new Error('Capture exactly three examples first');const candidate=fit(trials,background),frames:VerificationFrame[]=[];for(const window of candidates){const result=await model!.infer(window);if(session!==run)return;frames.push({scores:result.scores,personal:match(candidate,result.embedding)});}if(verifyPersonalWindows(frames,personalKind)){profile=candidate;post('verified',session);}else post('miss',session);return;}
    if(!best||(id!==0&&bestRms<=1e-8))throw new Error('No usable audio window was captured');const selected=await model!.infer(best);if(session!==run)return;
    if(id===0){background=selected.embedding;post('captured',session);return;}if(trials.some(t=>t.id===id))throw new Error('Each example needs a distinct capture');if(trials.length>=3)throw new Error('Exactly three examples are allowed');trials.push({id,v:selected.embedding,rmsDb:20*Math.log10(bestRms),clipped:0});post('captured',session,{count:trials.length});
   }catch(error){if(session===run)post(kind==='verify'?'miss':'error',session,{error:String(error)});}})();
 };
 port.start();port.postMessage({type:'credit'});
}
self.onmessage=(event:MessageEvent<Request>)=>{const m=event.data;if(m.type==='cancel'){if(m.runId===run){run++;void model?.close();model=undefined;background=undefined;trials=[];profile=undefined;}return;}
 if(m.type==='init'){run=m.runId;trials=[];background=undefined;profile=undefined;void openModel(new URL(m.base!)).then(async opened=>{if(run!==m.runId){await opened.close();return;}model=opened;await opened.infer(new Float32Array(WINDOW));post('ready',run);}).catch(error=>post('error',run,{error:String(error)}));return;}
 if(m.runId!==run||!model)return;if((m.type==='capture-port'||m.type==='verify-port')&&m.port){collect(m.port,m.type==='verify-port'?'verify':'capture',m.trialId!,m.runId,m.kind);return;}if(m.type==='accept'&&profile)post('active',run,{profile,kind:m.kind||'bell'});
};
