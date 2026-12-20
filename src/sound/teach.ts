/** Consent based local teaching. PCM travels directly from the worklet to its worker. */
export type TeachingSession={cancel:()=>void};
type TeachingMessage={type:string;runId:number;count?:number;seconds?:number;error?:string;profile?:Profile;kind?:'bell'|'kettle'};
import type {Profile} from './profile';
let nextRunId=1;
let activeProfile:{profile:Profile;kind:'bell'|'kettle'}|undefined;
export function getActivePersonalProfile(){return activeProfile;}
export function setActivePersonalProfile(value:{profile:Profile;kind:'bell'|'kettle'}|undefined){activeProfile=value;}
export function beginTeaching(root:HTMLElement):TeachingSession {
 const runId=nextRunId++,worker=new Worker(new URL('./teach.worker.ts',import.meta.url),{type:'module'});
 let disposed=false,serial=0,nextTrialId=0,examples=0,verified=false,capturing=false,release=()=>{},captureFinished:(()=>void)|undefined;
 const status=root.querySelector<HTMLElement>('#teach-status'),use=root.querySelector<HTMLButtonElement>('#use-profile');
 const setStatus=(text:string)=>{if(!disposed&&status)status.textContent=text;};
 worker.onmessage=(event:MessageEvent<TeachingMessage>)=>{const m=event.data;if(disposed||m.runId!==runId)return;
  if(m.type==='ready')setStatus('Ready. Each capture button requests microphone access separately.');
  else if(m.type==='progress')setStatus(`Capturing locally… ${m.seconds||0} of 3 seconds`);
  else if(m.type==='audio-complete'){release();captureFinished?.();captureFinished=undefined;}
  else if(m.type==='captured'){if(m.count!==undefined)examples=m.count;setStatus(m.count===undefined?'Background captured. Microphone off.':`Example ${m.count} of 3 captured. Microphone off.`);}
  else if(m.type==='miss'){verified=false;if(use)use.disabled=true;setStatus('Try again. This attempt did not change your sound profile.');}
  else if(m.type==='verified'){verified=true;if(use)use.disabled=false;setStatus('Sound verified. Choose Use this sound to apply it.');}
  else if(m.type==='active'&&m.profile){activeProfile={profile:m.profile,kind:m.kind||'bell'};setStatus('Sound profile active for this session.');root.dispatchEvent(new CustomEvent('personal-sound-profile',{bubbles:true,detail:activeProfile}));}else if(m.type==='error')setStatus(m.error||'Teaching stopped.');
 };
 worker.onerror=()=>setStatus('Teaching stopped because the sound model could not start.');
 worker.postMessage({type:'init',runId,base:new URL('sound/',document.baseURI).href});
 const capture=async(kind:'background'|'example'|'verify',trialId:number)=>{
  if(disposed||capturing)return;capturing=true;const mySerial=++serial;verified=false;if(use)use.disabled=true;setStatus('Requesting microphone for this capture…');
  let stream:MediaStream|undefined,context:AudioContext|undefined,source:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|undefined,workerPort:MessagePort|undefined,workletPort:MessagePort|undefined;
  let cleaned=false;const cleanup=()=>{if(cleaned)return;cleaned=true;workerPort?.close();workletPort?.close();node?.port.close();node?.disconnect();source?.disconnect();stream?.getTracks().forEach(t=>t.stop());if(context&&context.state!=='closed')void context.close();};release=cleanup;
  try{context=new AudioContext({sampleRate:16000});if(context.sampleRate!==16000)throw new Error('16 kHz audio is unavailable');const resumed=context.resume();
   stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});if(disposed||mySerial!==serial)return;
   await resumed;await context.audioWorklet.addModule(new URL('./audio.worklet.js',import.meta.url));
   source=context.createMediaStreamSource(stream);node=new AudioWorkletNode(context,'signsense-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});const ports=new MessageChannel();workerPort=ports.port1;workletPort=ports.port2;
   const personalKind=root.querySelector<HTMLSelectElement>('#teach-kind')?.value==='kettle'?'kettle':'bell';worker.postMessage({type:kind==='verify'?'verify-port':'capture-port',runId,trialId,port:workerPort,kind:personalKind},[workerPort]);workerPort=undefined;
   node.port.postMessage({type:'connect',port:workletPort},[workletPort]);workletPort=undefined;source.connect(node);node.connect(context.destination);setStatus('Capturing locally… 0 of 3 seconds');
   await new Promise<void>(resolve=>{captureFinished=()=>{window.clearTimeout(timeout);resolve();};const timeout=window.setTimeout(()=>{captureFinished=undefined;resolve();},4500);const check=()=>{if(disposed||serial!==mySerial){clearTimeout(timeout);captureFinished=undefined;resolve();}};document.addEventListener('visibilitychange',check,{once:true});});
  }catch(error){setStatus(String(error));}
  finally{cleanup();if(release===cleanup)release=()=>{};capturing=false;}
 };
 root.querySelector<HTMLButtonElement>('#teach-background')?.addEventListener('click',()=>void capture('background',0));
 for(let i=1;i<=3;i++)root.querySelector<HTMLButtonElement>(`#teach-example-${i}`)?.addEventListener('click',()=>{if(examples>=3){setStatus('Three examples are already captured.');return;}void capture('example',++nextTrialId);});
 root.querySelector<HTMLButtonElement>('#teach-verify')?.addEventListener('click',()=>void capture('verify',++nextTrialId));
 use?.addEventListener('click',()=>{if(verified){const kind=root.querySelector<HTMLSelectElement>('#teach-kind')?.value==='kettle'?'kettle':'bell';worker.postMessage({type:'accept',runId,kind});}});
 const cancel=()=>{if(disposed)return;serial++;disposed=true;release();worker.postMessage({type:'cancel',runId});worker.terminate();if(use)use.disabled=true;const panel=root.querySelector<HTMLElement>('#sound-teach');if(panel)panel.hidden=true;const state=root.querySelector<HTMLElement>('#sound-state');if(state)state.textContent='Stopped';};
 root.querySelector<HTMLButtonElement>('#teach-cancel')?.addEventListener('click',cancel);const onVisibility=()=>{if(document.hidden)cancel();};document.addEventListener('visibilitychange',onVisibility,{once:true});return{cancel};
}
