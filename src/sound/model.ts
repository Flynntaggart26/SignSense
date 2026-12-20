import * as ort from 'onnxruntime-web';

type Asset={path:string,size:number,sha256:string};
type Manifest={version:number,inputs:{name:string,shape:number[]},outputs:{scores:string,embedding:string},assets:{model:Asset,classMap:Asset,wasm:Asset}};
const sha=(bytes:ArrayBuffer)=>crypto.subtle.digest('SHA-256',bytes).then(x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''));

async function checked(base:URL,asset:Asset):Promise<ArrayBuffer>{
  if(!asset||typeof asset.path!=='string'||!Number.isSafeInteger(asset.size)||asset.size<=0||!/^[a-f0-9]{64}$/.test(asset.sha256)) throw new Error('Invalid sound asset manifest');
  const url=new URL(asset.path,base);
  if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname)) throw new Error('Sound asset escapes base URL');
  const response=await fetch(url);
  if(!response.ok)throw new Error(`Unable to load sound asset: ${asset.path}`);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==asset.size||await sha(bytes)!==asset.sha256)throw new Error(`Sound asset integrity check failed: ${asset.path}`);
  return bytes;
}

export async function openModel(base:URL):Promise<{infer:(pcm:Float32Array)=>Promise<{scores:Float32Array,embedding:Float32Array}>,close:()=>Promise<void>}>{
  const manifestResponse=await fetch(new URL('manifest.json',base));
  if(!manifestResponse.ok)throw new Error('Sound manifest unavailable');
  const manifest=await manifestResponse.json() as Manifest;
  if(manifest.version!==1||manifest.inputs?.name!=='pcm'||JSON.stringify(manifest.inputs.shape)!=='[1,15600]'||manifest.outputs?.scores!=='scores'||manifest.outputs?.embedding!=='embedding')throw new Error('Unsupported sound manifest');
  const [modelBytes,labelBytes,wasmBytes]=await Promise.all([checked(base,manifest.assets?.model),checked(base,manifest.assets?.classMap),checked(base,manifest.assets?.wasm)]);
  const labels=new TextDecoder().decode(labelBytes).trim().split(/\r?\n/);
  if(labels.length!==522||!labels[0].startsWith('index,')||labels.slice(1).some((line,index)=>!line.startsWith(`${index},`)))throw new Error('Unexpected YAMNet class map');
  const expectedLabels=[['349,','Doorbell'],['350,','Ding-dong'],['353,','Knock'],['384,','Telephone bell ringing'],['385,','Ringtone'],['393,','Smoke detector'],['394,','Fire alarm']];
  if(expectedLabels.some(([id,name])=>!labels.slice(1).some(line=>line.startsWith(id)&&line.toLowerCase().includes(name.toLowerCase()))))throw new Error('YAMNet class mapping is incomplete');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths={wasm:new URL(manifest.assets.wasm.path,base).href};
  ort.env.wasm.wasmBinary=new Uint8Array(wasmBytes);
  const session=await ort.InferenceSession.create(modelBytes,{executionProviders:['wasm']});
  if(!session.inputNames.includes('pcm')||!session.outputNames.includes('scores')||!session.outputNames.includes('embedding')){await session.release();throw new Error('Unexpected YAMNet graph signature');}
  return {
    infer:async(pcm)=>{
      if(!(pcm instanceof Float32Array)||pcm.length!==15600||!pcm.every(Number.isFinite))throw new Error('YAMNet expects 15600 finite float samples');
      const result=await session.run({pcm:new ort.Tensor('float32',pcm,[1,15600])});
      const scores=result.scores,embedding=result.embedding;
      if(!scores||!embedding||scores.dims.join(',')!=='1,521'||embedding.dims.join(',')!=='1,1024' || !(scores.data instanceof Float32Array)||!(embedding.data instanceof Float32Array))throw new Error('Unexpected YAMNet output dimensions');
      const embeddingValid=embedding.data.every(Number.isFinite);
      const maxScoreError=Math.max(...scores.data.map(value=>value<0?-value:value>1?value-1:0));
      if(!embeddingValid||!Number.isFinite(maxScoreError)||maxScoreError>0.001)throw new Error('YAMNet returned invalid numeric values');
      const normalizedScores=scores.data.map(value=>Math.max(0,Math.min(1,value)));
      return {scores:normalizedScores,embedding:embedding.data};
    },
    close:()=>session.release()
  };
}
