/// <reference lib="WebWorker" />
import * as ort from 'onnxruntime-web/wasm';
import {VOICE_BASE,findNeuralVoice,splitTextIntoChunks,type NeuralVoiceDefinition} from './voices';

type InMessage=
  |{type:'init';base:string}
  |{type:'prepare';id:number;voiceId:string}
  |{type:'synthesize';id:number;voiceId:string;text:string}
  |{type:'cancel';id:number};

type WorkerScope={
  postMessage:(message:unknown,transfer?:Transferable[])=>void;
  onmessage:((event:MessageEvent<InMessage>)=>void)|null;
};
const scope=self as unknown as WorkerScope;
const CACHE_NAME='signsense-tts-v1';
const MODEL_NAMES=new Set(['.onnx','.json']);
const modelPromises=new Map<string,Promise<ArrayBuffer>>();
const configPromises=new Map<string,Promise<any>>();
const cancelled=new Set<number>();

let base='';
let ortConfigured=false;
let activeSession:{voiceId:string;session:ort.InferenceSession;config:any;outputName:string}|null=null;
let queue:Promise<void>=Promise.resolve();


const errorMessage=(error:unknown)=>error instanceof Error?error.message:String(error??'Bilinmeyen hata');
const abortError=()=>{const error=new Error('İşlem iptal edildi.');error.name='AbortError';return error;};

const postProgress=(id:number,voiceId:string,stage:string,extra:Record<string,unknown>={},force=false)=>{
  if(!force&&stage!=='synthesizing'&&stage!=='loading'&&stage!=='downloading')return;
  scope.postMessage({type:'progress',id,voiceId,stage,...extra});
};

const throttledProgress=(id:number,voiceId:string,stage:'loading'|'downloading',force=false)=>{
  const state={at:0,percent:-1};
  return (loaded:number,total:number,immediate=false)=>{
    const now=Date.now();
    const percent=total?Math.round((loaded/total)*100):-1;
    if(!force&&!immediate&&now-state.at<180&&(percent===state.percent||percent-state.percent<2))return;
    if(immediate||percent!==state.percent||now-state.at>=180){
      state.at=now;state.percent=percent;
      postProgress(id,voiceId,stage,{loaded,total},true);
    }
  };
};

const readWithProgress=async(response:Response,onProgress?:(loaded:number,total:number)=>void):Promise<ArrayBuffer>=>{
  const total=Number(response.headers.get('content-length'))||0;
  if(!response.body||!onProgress){
    const buffer=await response.arrayBuffer();
    onProgress?.(buffer.byteLength,total||buffer.byteLength);
    return buffer;
  }
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[];
  let loaded=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(!value)continue;
    chunks.push(value);
    loaded+=value.length;
    onProgress(loaded,total);
  }
  const merged=new Uint8Array(loaded);
  let offset=0;
  for(const chunk of chunks){merged.set(chunk,offset);offset+=chunk.length;}
  return merged.buffer;
};

const openCache=async():Promise<Cache|null>=>{
  try{
    if(typeof caches==='undefined')return null;
    return await caches.open(CACHE_NAME);
  }catch{return null;}
};

const fetchJson=async(url:string,cacheable:boolean):Promise<any>=>{
  const existing=configPromises.get(url);
  if(existing)return existing;
  const promise=(async()=>{
    const cache=cacheable?await openCache():null;
    if(cache){
      try{
        const hit=await cache.match(url);
        if(hit)return await hit.json();
      }catch{}
    }
    const response=await fetch(url,{credentials:'same-origin'});
    if(!response.ok)throw new Error(`Ses yapılandırması yüklenemedi (${response.status}).`);
    const text=await response.text();
    if(cache){
      try{await cache.put(url,new Response(text,{headers:{'Content-Type':'application/json'}}));}catch{}
    }
    return JSON.parse(text);
  })();
  configPromises.set(url,promise);
  try{return await promise;}catch(error){configPromises.delete(url);throw error;}
};

const fetchModel=async(url:string,cacheable:boolean,onProgress?:(loaded:number,total:number)=>void):Promise<ArrayBuffer>=>{
  const existing=modelPromises.get(url);
  if(existing)return existing;
  const promise=(async()=>{
    const cache=cacheable?await openCache():null;
    if(cache){
      try{
        const hit=await cache.match(url);
        if(hit){
          const buffer=await hit.arrayBuffer();
          onProgress?.(buffer.byteLength,buffer.byteLength);
          return buffer;
        }
      }catch{}
    }
    const response=await fetch(url);
    if(!response.ok)throw new Error(`Ses dosyası indirilemedi (${response.status}).`);
    const buffer=await readWithProgress(response,onProgress);
    if(cache){
      try{await cache.put(url,new Response(buffer,{headers:{'Content-Type':'application/octet-stream'}}));}catch{}
    }
    return buffer;
  })();
  modelPromises.set(url,promise);
  try{return await promise;}finally{modelPromises.delete(url);}
};

const configureOrt=async()=>{
  if(ortConfigured)return;
  if(!base)throw new Error('Ses motoru başlatılmadı.');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.simd=true;
  (ort.env.wasm as any).proxy=false;
  (ort.env.wasm as any).wasmPaths={
    'ort-wasm-simd.wasm':new URL('ort-wasm-simd.wasm',base).href,
    'ort-wasm.wasm':new URL('ort-wasm.wasm',base).href,
    'ort-wasm-threaded.wasm':new URL('ort-wasm-simd-threaded.wasm',base).href,
    'ort-wasm-simd-threaded.wasm':new URL('ort-wasm-simd-threaded.wasm',base).href,
  };
  ortConfigured=true;
};

const getVoiceSession=async(id:number,voiceId:string,onStage:(stage:string,loaded?:number,total?:number,force?:boolean)=>void)=>{
  const def=findNeuralVoice(voiceId);
  if(!def)throw new Error('Seçilen nöral ses bulunamadı.');
  await configureOrt();
  if(activeSession?.voiceId===def.id)return activeSession;
  if(activeSession){
    const previous=activeSession.session;
    activeSession=null;
    try{await previous.release();}catch{}
  }
  const modelUrl=def.bundled?new URL(`${def.localBase}.onnx`,base).href:`${VOICE_BASE}${def.remoteBase}.onnx`;
  const configUrl=def.bundled?new URL(`${def.localBase}.onnx.json`,base).href:`${VOICE_BASE}${def.remoteBase}.onnx.json`;
  const configPromise=fetchJson(configUrl,!def.bundled);
  const stage=def.bundled?'loading':'downloading';
  const progress=throttledProgress(id,voiceId,stage);
  progress(0,0,true);
  const modelPromise=def.bundled?fetchModel(modelUrl,false,progress):fetchModel(modelUrl,true,progress);
  const [config,model]=await Promise.all([configPromise,modelPromise]);
  if(cancelled.has(id))throw abortError();
  postProgress(id,voiceId,'loading',{loaded:0,total:0,indeterminate:true},true);
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
  if(cancelled.has(id)){
    try{await session.release();}catch{}
    throw abortError();
  }
  const outputName=session.outputNames?.[0]??'output';
  activeSession={voiceId:def.id,session,config,outputName};
  postProgress(id,voiceId,'ready',{},true);
  return activeSession;
};

const phonemize=async(text:string,espeakVoice:string):Promise<number[]>=>{
  if(!base)throw new Error('Ses motoru başlatılmadı.');
  const moduleUrl=new URL('piper_phonemize.js',base).href;
  let loaded:any;
  try{
    loaded=await import(/* @vite-ignore */ moduleUrl);
  }catch(error){
    throw new Error(`Ses işlemcisi yüklenemedi: ${errorMessage(error)}`);
  }
  const factory=loaded?.default??loaded;
  if(typeof factory!=='function')throw new Error('Ses işlemcisi başlatılamadı.');
  return new Promise<number[]>((resolve,reject)=>{
    let settled=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const finish=(error?:unknown,ids?:number[])=>{
      if(settled)return;
      settled=true;
      if(timer!==undefined)clearTimeout(timer);
      if(error!==undefined)reject(error instanceof Error?error:new Error(errorMessage(error)));
      else resolve(ids??[]);
    };
    timer=setTimeout(()=>finish(new Error('Ses işlemcisi yanıt vermedi.')),20000);
    // The Emscripten entry point can only run main once per instance, so each
    // chunk gets its own instance (the browser caches the wasm/data files).
    factory({
      print:(data:string)=>{
        if(settled)return;
        try{
          const parsed=JSON.parse(data);
          if(!Array.isArray(parsed?.phoneme_ids))throw new Error('Ses işlemcisi geçersiz çıktı verdi.');
          finish(undefined,parsed.phoneme_ids);
        }catch(error){
          finish(error);
        }
      },
      printErr:(message:string)=>{console.warn('[piper]',message);},
      locateFile:(file:string)=>new URL(file,base).href,
    }).then((module:any)=>{
      if(settled)return;
      try{
        module.callMain(['-l',espeakVoice,'--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data']);
      }catch(error){
        finish(error);
      }
    }).catch((error:unknown)=>finish(error));
  });
};

const synthesize=async(id:number,voiceId:string,text:string)=>{
  const entry=await getVoiceSession(id,voiceId,(stage,loaded=0,total=0,force=false)=>{
    if(stage==='ready')return;
    postProgress(id,voiceId,stage,stage==='loading'&&total===0&&loaded===0?{indeterminate:true}:{loaded,total},force);
  });
  const chunks=splitTextIntoChunks(text);
  if(!chunks.length)throw new Error('Okunacak metin yok.');
  const {session,config,outputName}=entry;
  const sampleRate=Number(config?.audio?.sample_rate)||22050;
  const inference=config?.inference??{};
  const noiseScale=Number(inference.noise_scale??0.667);
  const lengthScale=Number(inference.length_scale??1);
  const noiseW=Number(inference.noise_w??0.8);
  const hasSpeakers=Object.keys(config?.speaker_id_map??{}).length>0;
  const espeakVoice=String(config?.espeak?.voice??'en-us');
  const pieces:Float32Array[]=[];
  for(let index=0;index<chunks.length;index++){
    if(cancelled.has(id))throw abortError();
    postProgress(id,voiceId,'synthesizing',{chunk:index+1,chunks:chunks.length},true);
    const phonemeIds=await phonemize(chunks[index],espeakVoice);
    if(cancelled.has(id))throw abortError();
    if(!phonemeIds?.length)throw new Error('Metin seslendirilemedi.');
    const feeds:Record<string,ort.Tensor>={
      input:new ort.Tensor('int64',BigInt64Array.from(phonemeIds,value=>BigInt(value)),[1,phonemeIds.length]),
      input_lengths:new ort.Tensor('int64',BigInt64Array.from([BigInt(phonemeIds.length)]),[1]),
      scales:new ort.Tensor('float32',Float32Array.from([noiseScale,lengthScale,noiseW]),[3]),
    };
    if(hasSpeakers)feeds.sid=new ort.Tensor('int64',BigInt64Array.from([0n]),[1]);
    const output=await session.run(feeds);
    if(cancelled.has(id))throw abortError();
    const tensor=output[outputName]??output.output??output[Object.keys(output)[0]];
    if(!tensor)throw new Error('Ses üretilemedi.');
    pieces.push(Float32Array.from(tensor.data as ArrayLike<number>));
    // Yield so cancel messages posted while a long text is synthesized are handled.
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(cancelled.has(id))throw abortError();
  const gap=Math.round(sampleRate*0.06);
  const total=pieces.reduce((sum,piece)=>sum+piece.length,0)+gap*Math.max(0,pieces.length-1);
  const merged=new Float32Array(total);
  let offset=0;
  pieces.forEach((piece,index)=>{
    merged.set(piece,offset);
    offset+=piece.length;
    if(index<pieces.length-1)offset+=gap;
  });
  cancelled.delete(id);
  scope.postMessage({type:'result',id,voiceId,pcm:merged.buffer,sampleRate},[merged.buffer]);
};

const prepare=async(id:number,voiceId:string)=>{
  const def=findNeuralVoice(voiceId);
  if(!def)throw new Error('Seçilen nöral ses bulunamadı.');
  if(def.bundled){
    postProgress(id,voiceId,'ready',{},true);
    return;
  }
  const baseUrl=`${VOICE_BASE}${def.remoteBase}`;
  const progress=throttledProgress(id,voiceId,'downloading');
  progress(0,0,true);
  const cache=await openCache();
  if(cache){
    try{
      const hit=await cache.match(`${baseUrl}.onnx`);
      if(hit){
        const buffer=await hit.arrayBuffer();
        progress(buffer.byteLength,buffer.byteLength,true);
        postProgress(id,voiceId,'ready',{},true);
        return;
      }
    }catch{}
  }
  await Promise.all([
    fetchJson(`${baseUrl}.onnx.json`,true),
    fetchModel(`${baseUrl}.onnx`,true,progress),
  ]);
  progress(def.sizeBytes,def.sizeBytes,true);
  postProgress(id,voiceId,'ready',{},true);
};

const handle=async(message:InMessage)=>{
  if(message.type==='init'){base=message.base;return;}
  if(message.type==='cancel'){
    cancelled.add(message.id);
    return;
  }
  if(message.type==='prepare'){
    try{
      await prepare(message.id,message.voiceId);
      cancelled.delete(message.id);
      scope.postMessage({type:'prepared',id:message.id,voiceId:message.voiceId});
    }catch(error){
      postProgress(message.id,message.voiceId,'error',{message:errorMessage(error)},true);
      scope.postMessage({type:'error',id:message.id,voiceId:message.voiceId,message:errorMessage(error)});
    }
    return;
  }
  if(message.type==='synthesize'){
    try{await synthesize(message.id,message.voiceId,message.text);}
    catch(error){
      cancelled.delete(message.id);
      scope.postMessage({type:'error',id:message.id,voiceId:message.voiceId,message:errorMessage(error),aborted:(error as any)?.name==='AbortError'});
    }
  }
};

scope.onmessage=(event:MessageEvent<InMessage>)=>{
  const message=event.data;
  if(!message||typeof message!=='object')return;
  if(message.type==='synthesize'){
    queue=queue.then(()=>handle(message)).catch(()=>{});
    return;
  }
  void handle(message);
};
