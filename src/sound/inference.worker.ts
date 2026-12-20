import {openModel} from './model';
import {windows} from './windows';
import {detector,type Kind} from './events';
import {match,type Profile} from './profile';

type Msg={type:string;session:number;enabled?:Kind[];base?:string;samples?:Float32Array;firstSample?:number;port?:MessagePort;personal?:Profile;personalKind?:'bell'|'kettle'};
let active=0,closeModel:(()=>Promise<void>)|undefined,accept:((pcm:Float32Array,first:number)=>void)|undefined,personal:Profile|undefined;
let busy=false,pending:{pcm:Float32Array;first:number}|undefined,latestSample=0;
let pcmPort:MessagePort|undefined;
self.onmessage=(event:MessageEvent<Msg>)=>{
  const m=event.data;
  if(m.type==='init'){
    active=m.session;busy=false;pending=undefined;latestSample=0;personal=m.personal;pcmPort?.close();pcmPort=undefined;
    void (async()=>{try{const model=await openModel(new URL(m.base!));if(active!==m.session){await model.close();return;}closeModel=model.close;
      // Compile and warm WASM on synthetic silence before requesting microphone permission.
      await model.infer(new Float32Array(15600));if(active!==m.session){await model.close();return;}
      const step=detector(m.enabled||[],m.personalKind);let announced=false;
      const run=async(job:{pcm:Float32Array;first:number})=>{busy=true;const end=job.first+job.pcm.length;try{const result=await model.infer(job.pcm);if(active!==m.session)return;if(latestSample-end>16000)return;const at=end/16000*1000;const personalScore=personal?match(personal,result.embedding):undefined;const hits=step(result.scores,at,personalScore);if(!announced){announced=true;self.postMessage({type:'listening',session:m.session});}for(const hit of hits)self.postMessage({type:'hit',session:m.session,hit});}catch(error){if(active===m.session)self.postMessage({type:'error',session:m.session,message:String(error)});}finally{busy=false;if(active===m.session&&pending){const next=pending;pending=undefined;void run(next);}}};
      accept=windows((pcm,first)=>{const job={pcm,first};if(busy){pending=job;return;}void run(job);});
      self.postMessage({type:'ready',session:m.session});
    }catch(error){if(active===m.session)self.postMessage({type:'error',session:m.session,message:String(error)});}})();
  }else if(m.type==='pcm-port'&&m.session===active&&m.port){pcmPort=m.port;pcmPort.onmessage=e=>{const data=e.data as {type:string;samples?:Float32Array;firstSample?:number};if(active!==m.session||data.type!=='pcm'||!data.samples)return;latestSample=(data.firstSample||0)+data.samples.length;accept?.(data.samples,data.firstSample||0);pcmPort?.postMessage({type:'credit'});};pcmPort.start();}
  else if(m.type==='stop'&&m.session===active){active++;accept=undefined;pending=undefined;pcmPort?.close();pcmPort=undefined;void closeModel?.();closeModel=undefined;}
};
