import type {Hit,Kind} from './events';
import type {Profile} from './profile';
export type State='off'|'loading'|'permission'|'warming'|'listening'|'stopped'|'interrupted'|'error';
export type Capture={ready:Promise<void>;stop:()=>void};
type WorkerMessage={type:string;session:number;hit?:Hit;message?:string};
export type PersonalProfile={profile:Profile;kind:'bell'|'kettle'};

/** Local only audio capture. Microphone permission is requested after the model reports ready. */
export function listen(enabled:Kind[],emit:(hit:Hit)=>void,state:(s:State)=>void,devices:Pick<MediaDevices,'getUserMedia'>=navigator.mediaDevices,personal?:PersonalProfile):Capture {
  const session=++serial; let stopped=false,stream:MediaStream|undefined,context:AudioContext|undefined,source:MediaStreamAudioSourceNode|undefined,worklet:AudioWorkletNode|undefined,worker:Worker|undefined,channel:MessageChannel|undefined,timer:number|undefined;
  const check=()=>{if(!stopped&&(document.hidden||context?.state==='suspended'))stop();};
  const clean=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;window.removeEventListener('pagehide',check);document.removeEventListener('visibilitychange',check);stream?.getTracks().forEach(t=>t.stop());stream=undefined;worklet?.port.close();worklet?.disconnect();worklet=undefined;channel?.port1.close();channel?.port2.close();channel=undefined;source?.disconnect();source=undefined;worker?.terminate();worker=undefined;if(context&&context.state!=='closed')void context.close();context=undefined;};
  const stop=(next:State='stopped')=>{if(stopped)return;stopped=true;serial++;clean();state(next);};
  let resume:Promise<void>;
  try { context=new AudioContext({sampleRate:16000});if(context.sampleRate!==16000)throw new Error('16 kHz audio is unavailable');resume=context.resume(); }
  catch { state('error'); return {ready:Promise.resolve(),stop:()=>{}}; }
  const ready=(async()=>{
    state('loading');
    try {
      await resume;
      worker=new Worker(new URL('./inference.worker.ts',import.meta.url),{type:'module'});
      await new Promise<void>((resolve,reject)=>{const w=worker!;const timeout=setTimeout(()=>reject(new Error('Model load timed out')),120000);w.onmessage=e=>{const m=e.data as WorkerMessage;if(m.session!==session)return;if(m.type==='ready'){clearTimeout(timeout);resolve();}else if(m.type==='error'){clearTimeout(timeout);reject(new Error(m.message||'Model unavailable'));}};w.onerror=()=>{clearTimeout(timeout);reject(new Error('Inference worker failed'));};w.postMessage({type:'init',session,enabled,base:new URL('sound/',document.baseURI).href,personal:personal?.profile,personalKind:personal?.kind});});
      if(stopped)return;
      state('permission');stream=await devices.getUserMedia({video:false,audio:{channelCount:{ideal:1},echoCancellation:{ideal:false},noiseSuppression:{ideal:false},autoGainControl:{ideal:false}}});
      if(stopped){stream.getTracks().forEach(t=>t.stop());stream=undefined;return;}
      await context.audioWorklet.addModule(new URL('./audio.worklet.js',import.meta.url));
      if(stopped)return;source=context.createMediaStreamSource(stream);worklet=new AudioWorkletNode(context,'signsense-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
      channel=new MessageChannel();worker.postMessage({type:'pcm-port',session,port:channel.port1},[channel.port1]);worklet.port.postMessage({type:'connect',port:channel.port2},[channel.port2]);
      worker.onmessage=e=>{if(stopped)return;const m=e.data as WorkerMessage;if(m.session!==session)return;if(m.type==='hit'&&m.hit)emit(m.hit);if(m.type==='listening'){if(timer!==undefined)clearTimeout(timer);timer=undefined;state('listening');}if(m.type==='error')stop();};
      source.connect(worklet);worklet.connect(context.destination);state('warming');
      const failed=()=>stop('interrupted');stream.getTracks().forEach(t=>{t.addEventListener('ended',failed);t.addEventListener('mute',failed);});
      timer=window.setTimeout(()=>stop(),3000);
      window.addEventListener('pagehide',check);document.addEventListener('visibilitychange',check);context.addEventListener('statechange',check);
    } catch { if(!stopped){clean();stopped=true;state('error');} }
  })();
  return {ready,stop};
}
let serial=0;
