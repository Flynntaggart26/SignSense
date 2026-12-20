import {openModel} from './model';
import {windows} from './windows';
import {detector,type Kind} from './events';

type Msg={type:string;session:number;enabled?:Kind[];base?:string;samples?:Float32Array;firstSample?:number};
let active=0,closeModel:(()=>Promise<void>)|undefined,accept:((pcm:Float32Array,first:number)=>void)|undefined;
self.onmessage=(event:MessageEvent<Msg>)=>{
  const m=event.data;
  if(m.type==='init'){
    active=m.session;
    void (async()=>{try{const model=await openModel(new URL(m.base!));if(active!==m.session){await model.close();return;}closeModel=model.close;const step=detector(m.enabled||[]);let announced=false;
      accept=windows((pcm,first)=>{const id=active;void model.infer(pcm).then(result=>{if(id!==active)return;const at=(first+pcm.length)/16000*1000;const hits=step(result.scores,at);if(!announced){announced=true;self.postMessage({type:'listening',session:id});}for(const hit of hits)self.postMessage({type:'hit',session:id,hit});}).catch(error=>{if(id===active)self.postMessage({type:'error',session:id,message:String(error)});});});
      self.postMessage({type:'ready',session:m.session});
    }catch(error){if(active===m.session)self.postMessage({type:'error',session:m.session,message:String(error)});}})();
  }else if(m.type==='pcm'&&m.session===active&&m.samples&&accept)accept(m.samples,m.firstSample||0);
  else if(m.type==='stop'&&m.session===active){active++;accept=undefined;void closeModel?.();closeModel=undefined;}
};
