import type {NeuralVoiceDefinition} from './voices';

export type PiperStage='downloading'|'loading'|'synthesizing'|'playing'|'ready'|'error';
export type PiperProgress={
  stage:PiperStage;
  loaded?:number;
  total?:number;
  indeterminate?:boolean;
  percent?:number;
  chunk?:number;
  chunks?:number;
  message?:string;
};
export type PiperResult={pcm:Float32Array;sampleRate:number};

export const canUseNeural=()=>{
  if(typeof window==='undefined'||typeof Worker!=='function')return false;
  const audio=window as any;
  return typeof (audio.AudioContext??audio.webkitAudioContext)==='function';
};

const abortError=()=>{const error=new Error('İşlem iptal edildi.');error.name='AbortError';return error;};

export function createPiperClient(){
  const assetBase=()=>new URL('tts/',document.baseURI).href;
  let worker:Worker|null=null;
  let nextId=1;
  const pending=new Map<number,{
    resolve:(value:any)=>void;
    reject:(error:Error)=>void;
    onProgress?:(progress:PiperProgress)=>void;
  }>();

  const failAll=(error:Error)=>{
    for(const task of pending.values())task.reject(error);
    pending.clear();
  };

  const ensureWorker=()=>{
    if(worker)return worker;
    const instance=new Worker(new URL('./piper.worker.ts',import.meta.url),{type:'module'});
    instance.onmessage=(event:MessageEvent)=>{
      const data=event.data;
      if(!data||typeof data!=='object'||typeof data.id!=='number')return;
      const task=pending.get(data.id);
      if(!task)return;
      if(data.type==='progress'){
        const total=Number(data.total)||0;
        const loaded=Number(data.loaded)||0;
        task.onProgress?.({
          stage:data.stage,
          loaded,
          total,
          indeterminate:!!data.indeterminate,
          percent:total>0?Math.min(100,Math.round((loaded/total)*100)):undefined,
          chunk:data.chunk,
          chunks:data.chunks,
          message:data.message,
        });
        return;
      }
      pending.delete(data.id);
      if(data.type==='result'){
        task.resolve({pcm:new Float32Array(data.pcm),sampleRate:Number(data.sampleRate)||22050});
      }else if(data.type==='prepared'){
        task.resolve(true);
      }else if(data.type==='error'){
        const error=new Error(data.message||'Ses üretilemedi.');
        if(data.aborted)error.name='AbortError';
        task.reject(error);
      }
    };
    instance.onerror=()=>{
      failAll(new Error('Ses motoru çalıştırılamadı.'));
      instance.terminate();
      if(worker===instance)worker=null;
    };
    instance.onmessageerror=()=>{
      failAll(new Error('Ses motorundan geçersiz yanıt geldi.'));
    };
    instance.postMessage({type:'init',base:assetBase()});
    worker=instance;
    return instance;
  };

  const post=(message:unknown)=>{
    const instance=ensureWorker();
    instance.postMessage(message);
  };

  const prepare=(voiceId:string,onProgress?:(progress:PiperProgress)=>void):Promise<boolean>=>{
    return new Promise<boolean>((resolve,reject)=>{
      try{
        const id=nextId++;
        pending.set(id,{
          resolve:value=>resolve(!!value),
          reject,
          onProgress,
        });
        post({type:'prepare',id,voiceId});
      }catch(error){reject(error instanceof Error?error:new Error('Ses motoru çalıştırılamadı.'));}
    });
  };

  const synthesize=(text:string,voiceId:string,onProgress?:(progress:PiperProgress)=>void):{
    id:number;
    promise:Promise<PiperResult>;
    cancel:()=>void;
  }=>{
    const id=nextId++;
    const promise=new Promise<PiperResult>((resolve,reject)=>{
      try{
        pending.set(id,{resolve,reject,onProgress});
        post({type:'synthesize',id,voiceId,text});
      }catch(error){pending.delete(id);reject(error instanceof Error?error:new Error('Ses motoru çalıştırılamadı.'));}
    });
    return {
      id,
      promise,
      cancel:()=>{
        if(!pending.has(id))return;
        pending.delete(id);
        try{worker?.postMessage({type:'cancel',id});}catch{}
      },
    };
  };

  const dispose=()=>{
    failAll(abortError());
    worker?.terminate();
    worker=null;
  };

  return {prepare,synthesize,dispose};
}

export type PiperClient=ReturnType<typeof createPiperClient>;
export type {NeuralVoiceDefinition};
