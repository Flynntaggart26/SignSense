import {NEURAL_VOICES,VOICE_BASE,TTS_CACHE_NAME,findNeuralVoice,type NeuralVoiceDefinition} from './voices';
import {canUseNeural,createPiperClient,type PiperClient,type PiperProgress,type PiperStage} from './piper-client';
import {t} from '../ui/strings';

export type TtsState='idle'|'speaking'|'paused'|'error';
export type TtsVoice={
  name:string;
  lang:string;
  local:boolean;
  kind:'neural'|'system';
  label:string;
  description?:string;
  bundled?:boolean;
  ready?:boolean;
  sizeMB?:number;
  license?:string;
};
export type TtsProgressEvent={
  type:'progress';
  owner?:number;
  voiceKey?:string;
  voiceId:string;
  voiceName:string;
  stage:PiperStage;
  loaded?:number;
  total?:number;
  indeterminate?:boolean;
  percent?:number;
  chunk?:number;
  chunks?:number;
};
export type TtsNoticeEvent={type:'notice';message:string;owner?:number;voiceKey?:string};
export type TtsDoneEvent={type:'done';voiceName:string;owner?:number;voiceKey?:string};
export type TtsCancelEvent={type:'cancel';owner?:number;voiceKey?:string};
export type TtsCatalogEvent={type:'catalog'};
export type TtsEvent=TtsProgressEvent|TtsNoticeEvent|TtsDoneEvent|TtsCatalogEvent|TtsCancelEvent;

export type TtsSpeakOptions={rate?:number;volume?:number;onEnd?:()=>void};
export type TtsHandle={id:number;voiceKey:string;cancel:()=>void};

type TtsOptions={onEvent?:(event:TtsEvent)=>void};

type SpeechRequest={
  text:string;
  voiceKey?:string;
  rate?:number;
  volume?:number;
  onEnd?:()=>void;
  owner?:number;
};

type NeuralSession={
  voice:NeuralVoiceDefinition;
  text:string;
  onEnd?:()=>void;
  cancelled:boolean;
  paused:boolean;
  ready:boolean;
  starting:boolean;
  pcm?:Float32Array;
  sampleRate?:number;
  source?:AudioBufferSourceNode;
  context:AudioContext;
  handle?:{cancel:()=>void};
  rate:number;
  volume:number;
  owner?:number;
};

const clampRate=(rate?:number)=>{
  if(rate===undefined||!Number.isFinite(rate))return 1;
  return Math.max(0.5,Math.min(2,rate));
};
const clampVolume=(volume?:number)=>{
  if(volume===undefined||!Number.isFinite(volume))return 1;
  return Math.max(0,Math.min(1,volume));
};

export function mountTts(options:TtsOptions={}){
  const synth=(window as any).speechSynthesis;
  const Utterance=(window as any).SpeechSynthesisUtterance;
  const piper:PiperClient|null=canUseNeural()?createPiperClient():null;
  const neuralAvailable=!!piper;
  let utterance:any|null=null;
  let state:TtsState='idle';
  // Text and callbacks of the current system utterance. Kept so pausing before
  // playback starts, or falling back from neural, can resume the same request.
  let pending:SpeechRequest|undefined;
  let systemSupported=false;
  let selectedVoiceName:string|null=neuralAvailable?NEURAL_VOICES[0].key:null;
  let voices:any[]=[];
  let active:NeuralSession|null=null;
  let activeOwner:number|undefined;
  let activeVoiceKey:string|undefined;
  let ownerSeq=0;
  let audioContext:AudioContext|null=null;
  const preparedNeural=new Set<string>();
  const preparations=new Map<string,Promise<boolean>>();
  const listeners=new Set<(event:TtsEvent)=>void>();
  if(options.onEvent)listeners.add(options.onEvent);

  try{
    if(typeof window!=='undefined'&&synth&&typeof Utterance==='function'){
      systemSupported=true;
    }
  }catch{
    systemSupported=false;
  }

  const loadVoices=()=>{
    voices=synth?.getVoices?.()??[];
  };
  if(synth){
    synth.onvoiceschanged=loadVoices;
    loadVoices();
  }

  const setState=(next:TtsState)=>{state=next;};
  const emit=(event:TtsEvent)=>{
    for(const listener of [...listeners]){
      try{listener(event);}catch{}
    }
  };
  const notice=(message:string,owner?:number,voiceKey?:string)=>{emit({type:'notice',message,owner,voiceKey});};

  // Remote voices downloaded before a reload are already in Cache Storage;
  // mark them ready so the library does not ask to download them again.
  const loadCachedVoices=()=>{
    if(!piper||typeof caches==='undefined')return;
    void (async()=>{
      try{
        const cache=await caches.open(TTS_CACHE_NAME);
        let changed=false;
        for(const def of NEURAL_VOICES){
          if(def.bundled||preparedNeural.has(def.id))continue;
          try{
            const hit=await cache.match(`${VOICE_BASE}${def.remoteBase}.onnx`);
            if(hit){preparedNeural.add(def.id);changed=true;}
          }catch{}
        }
        if(changed)emit({type:'catalog'});
      }catch{}
    })();
  };
  loadCachedVoices();

  const voiceRank=(voice:any)=>{
    const lang=String(voice.lang??'').toLowerCase();
    const local=!!voice.localService;
    if(lang.startsWith('tr')&&local)return 0;
    if(lang.startsWith('tr'))return 1;
    if(lang.startsWith('en')&&local)return 2;
    if(local)return 3;
    return 4;
  };

  const sortedSystemVoices=()=>[...voices].sort((a,b)=>voiceRank(a)-voiceRank(b));

  const pickSystemVoice=(voiceKey?:string)=>{
    if(!voices.length)return undefined;
    const key=voiceKey??selectedVoiceName;
    if(key){
      const name=key.startsWith('system:')?key.slice(7):key;
      const chosen=voices.find(voice=>voice.name===name||voice.voiceURI===name);
      if(chosen)return chosen;
    }
    return sortedSystemVoices()[0];
  };

  // voiceKey === undefined selects the shared default voice; a concrete key is
  // used by scoped callers (for example the graph panel) without changing it.
  const pickNeuralVoice=(voiceKey?:string):NeuralVoiceDefinition|undefined=>{
    if(!neuralAvailable)return undefined;
    const key=voiceKey===undefined?selectedVoiceName:voiceKey;
    if(!key)return voiceKey===undefined?NEURAL_VOICES[0]:undefined;
    if(!key.startsWith('neural:'))return undefined;
    return findNeuralVoice(key);
  };

  const emitProgress=(def:NeuralVoiceDefinition,progress:PiperProgress,owner?:number)=>{
    if(progress.stage==='ready')preparedNeural.add(def.id);
    emit({
      type:'progress',
      owner,
      voiceKey:def.key,
      voiceId:def.id,
      voiceName:def.name,
      stage:progress.stage,
      loaded:progress.loaded,
      total:progress.total,
      indeterminate:progress.indeterminate,
      percent:progress.percent,
      chunk:progress.chunk,
      chunks:progress.chunks,
    });
  };

  const getAudioContext=()=>{
    try{
      if(audioContext&&audioContext.state!=='closed')return audioContext;
      const audio=window as any;
      const Ctor=audio.AudioContext??audio.webkitAudioContext;
      if(typeof Ctor!=='function')return null;
      audioContext=new Ctor() as AudioContext;
      return audioContext;
    }catch{return null;}
  };

  const speakSystem=(request:SpeechRequest)=>{
    if(!synth||!systemSupported){setState('error');return;}
    try{synth.cancel();}catch{}
    pending=request;
    const text=request.text;
    utterance=new Utterance(text);
    utterance.lang='en-US';
    utterance.rate=clampRate(request.rate);
    utterance.pitch=1;
    utterance.volume=clampVolume(request.volume);
    const voice=pickSystemVoice(request.voiceKey);
    if(voice){utterance.voice=voice;utterance.lang=voice.lang;}
    const current=utterance;
    current.onstart=()=>{if(utterance===current)setState('speaking');};
    current.onend=()=>{
      if(utterance!==current)return;
      const finished=pending;
      setState('idle');
      utterance=null;
      pending=undefined;
      emit({type:'done',voiceName:String(voice?.name??'System voice'),owner:request.owner,voiceKey:request.voiceKey});
      finished?.onEnd?.();
    };
    current.onerror=()=>{if(utterance===current){setState('error');utterance=null;pending=undefined;}};
    try{synth.speak(utterance);setState('speaking');}catch{setState('error');utterance=null;pending=undefined;}
  };

  const fallbackFromNeural=(session:NeuralSession,error?:Error)=>{
    if(active!==session)return;
    active=null;
    try{session.source?.stop();}catch{}
    const reason=error?.message?`: ${error.message}`:'';
    if(systemSupported){
      notice(t(`${session.voice.name} neural voice could not be used${reason}. Reading with the system voice.`,`${session.voice.name} nöral sesi kullanılamadı${reason}. Sistem sesiyle okunuyor.`),session.owner,session.voice.key);
      if(session.context.state==='suspended')void session.context.resume().catch(()=>{});
      speakSystem({text:session.text,onEnd:session.onEnd,rate:session.rate,volume:session.volume,owner:session.owner,voiceKey:undefined});
    }else{
      notice(t(`${session.voice.name} neural voice could not be used${reason}.`,`${session.voice.name} nöral sesi kullanılamadı${reason}.`),session.owner,session.voice.key);
      setState('error');
    }
  };

  const startSource=async(session:NeuralSession)=>{
    if(active!==session||session.cancelled||!session.pcm||session.source||session.starting)return;
    const context=session.context;
    session.starting=true;
    try{
      if(context.state==='suspended'){
        await Promise.race([
          context.resume(),
          new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error(t('the browser blocked audio start','tarayıcı sesi başlatmayı engelledi'))),700)),
        ]);
      }
      if(context.state!=='running')throw new Error(t('the browser blocked audio start','tarayıcı sesi başlatmayı engelledi'));
      if(active!==session||session.cancelled||session.paused){session.starting=false;return;}
      const buffer=context.createBuffer(1,session.pcm.length,session.sampleRate||22050);
      buffer.copyToChannel(new Float32Array(session.pcm),0);
      const source=context.createBufferSource();
      source.buffer=buffer;
      if(source.playbackRate)source.playbackRate.value=session.rate;
      if('destination' in context&&context.destination)source.connect(context.destination);
      source.onended=()=>{
        if(active!==session)return;
        session.source=undefined;
        active=null;
        if(session.cancelled)return;
        setState('idle');
        pending=undefined;
        emit({type:'done',voiceName:session.voice.name,owner:session.owner,voiceKey:session.voice.key});
        session.onEnd?.();
      };
      session.source=source;
      session.starting=false;
      source.start();
      emit({
        type:'progress',
        owner:session.owner,
        voiceKey:session.voice.key,
        voiceId:session.voice.id,
        voiceName:session.voice.name,
        stage:'playing',
      });
    }catch(error){
      session.starting=false;
      if(active!==session||session.cancelled||session.paused)return;
      fallbackFromNeural(session,error instanceof Error?error:undefined);
    }
  };

  const startNeural=(def:NeuralVoiceDefinition,request:SpeechRequest)=>{
    if(!piper){speakSystem({...request,voiceKey:undefined});return;}
    const context=getAudioContext();
    if(!context){
      if(systemSupported){
        notice(t(`${def.name} neural voice could not start in this browser. Reading with the system voice.`,`${def.name} nöral sesi bu tarayıcıda başlatılamadı. Sistem sesiyle okunuyor.`),request.owner,def.key);
        speakSystem({...request,voiceKey:undefined});
      }else{
        setState('error');
      }
      return;
    }
    // Resume while the click/keypress gesture is still active so later
    // playback after model loading is not blocked by autoplay policies.
    if(context.state==='suspended')void context.resume().catch(()=>{});
    const session:NeuralSession={
      voice:def,
      text:request.text,
      onEnd:request.onEnd,
      cancelled:false,
      paused:false,
      ready:false,
      starting:false,
      context,
      rate:clampRate(request.rate),
      volume:clampVolume(request.volume),
      owner:request.owner,
    };
    active=session;
    setState('speaking');
    const handle=piper.synthesize(request.text,def.id,progress=>{
      if(active===session&&!session.cancelled)emitProgress(def,progress,session.owner);
    });
    session.handle=handle;
    handle.promise.then(result=>{
      if(active!==session||session.cancelled)return;
      session.ready=true;
      session.pcm=result.pcm;
      session.sampleRate=result.sampleRate;
      if(session.paused)return;
      void startSource(session);
    }).catch(error=>{
      if(active!==session||session.cancelled||(error as any)?.name==='AbortError')return;
      fallbackFromNeural(session,error instanceof Error?error:undefined);
    });
  };

  const startSpeech=(request:SpeechRequest)=>{
    activeOwner=request.owner;
    activeVoiceKey=request.voiceKey;
    const neural=pickNeuralVoice(request.voiceKey);
    if(neural&&piper){
      startNeural(neural,request);
      return;
    }
    if(request.voiceKey?.startsWith('neural:')&&!neuralAvailable&&systemSupported){
      const def=findNeuralVoice(request.voiceKey);
      notice(t(`${def?.name??'The selected'} neural voice is unavailable in this browser. Reading with the system voice.`,`${def?.name??'Seçilen'} nöral sesi bu tarayıcıda kullanılamıyor. Sistem sesiyle okunuyor.`),request.owner,request.voiceKey);
      speakSystem({...request,voiceKey:undefined});
      return;
    }
    if(systemSupported){speakSystem(request);return;}
    setState('error');
  };

  const stop=()=>{
    const wasActive=!!active||!!utterance||!!pending||state==='speaking'||state==='paused';
    const previousOwner=activeOwner;
    const previousVoiceKey=activeVoiceKey;
    if(active){
      const session=active;
      active=null;
      session.cancelled=true;
      try{session.handle?.cancel();}catch{}
      try{session.source?.stop();}catch{}
      session.source=undefined;
      session.pcm=undefined;
      if(session.context&&session.context.state==='suspended')void session.context.resume().catch(()=>{});
    }
    if(synth){try{synth.cancel();}catch{}}
    utterance=null;
    pending=undefined;
    activeOwner=undefined;
    activeVoiceKey=undefined;
    setState('idle');
    if(wasActive)emit({type:'cancel',owner:previousOwner,voiceKey:previousVoiceKey});
  };

  const speak=(text:string,onEnd?:()=>void):TtsHandle=>{
    stop();
    const owner=++ownerSeq;
    const voiceKey=selectedVoiceName??undefined;
    startSpeech({text,onEnd,owner,voiceKey,rate:1,volume:1});
    return {id:owner,voiceKey:voiceKey??'auto',cancel:()=>{if(activeOwner===owner&&(state==='speaking'||state==='paused'))stop();}};
  };

  // Speak with a specific voice without changing the shared default voice.
  const speakScoped=(voiceKey:string,text:string,options:TtsSpeakOptions={}):TtsHandle=>{
    stop();
    const owner=++ownerSeq;
    startSpeech({text,voiceKey,onEnd:options.onEnd,owner,rate:options.rate,volume:options.volume});
    return {id:owner,voiceKey,cancel:()=>{if(activeOwner===owner&&(state==='speaking'||state==='paused'))stop();}};
  };

  const pause=()=>{
    if(state!=='speaking')return;
    if(active){
      active.paused=true;
      setState('paused');
      if(active.context.state==='running'){try{void active.context.suspend();}catch{}}
      return;
    }
    if(!synth)return;
    try{synth.pause();}catch{return;}
    setState('paused');
  };

  const resume=()=>{
    if(state!=='paused')return;
    if(active){
      active.paused=false;
      setState('speaking');
      if(active.source){
        if(active.context.state==='suspended')void active.context.resume().catch(()=>{});
      }else if(active.ready){
        void startSource(active);
      }
      return;
    }
    if(!synth)return;
    if(pending&&!utterance){
      speakSystem(pending);
      return;
    }
    try{synth.resume();}catch{return;}
    setState('speaking');
  };

  const getVoices=():TtsVoice[]=>{
    const neural:TtsVoice[]=neuralAvailable?NEURAL_VOICES.map(voice=>({
      name:voice.key,
      lang:voice.lang,
      local:true,
      kind:'neural',
      label:voice.name,
      description:voice.description,
      bundled:voice.bundled,
      ready:voice.bundled||preparedNeural.has(voice.id),
      sizeMB:Math.round(voice.sizeBytes/1024/1024),
      license:voice.license,
    })):[];
    const system:TtsVoice[]=sortedSystemVoices().map(voice=>({
      name:`system:${voice.name}`,
      lang:String(voice.lang??''),
      local:!!voice.localService,
      kind:'system',
      label:String(voice.name),
      description:t('Browser voice','Tarayıcı sesi'),
    }));
    return [...neural,...system];
  };

  const selectVoice=(name:string)=>{selectedVoiceName=name;};

  const prepareVoice=(name:string):Promise<boolean>=>{
    const def=findNeuralVoice(name);
    if(!def||!piper)return Promise.resolve(false);
    if(def.bundled)return Promise.resolve(true);
    const existing=preparations.get(def.id);
    if(existing)return existing;
    const promise=piper.prepare(def.id,progress=>emitProgress(def,progress))
      .then(ok=>{
        if(ok)preparedNeural.add(def.id);
        return ok;
      })
      .catch(error=>{
        const message=error instanceof Error?error.message:t('unknown error','bilinmeyen hata');
        notice(t(`${def.name} could not be downloaded: ${message}`,`${def.name} indirilemedi: ${message}`));
        return false;
      })
      .finally(()=>{preparations.delete(def.id);});
    preparations.set(def.id,promise);
    return promise;
  };

  const subscribe=(listener:(event:TtsEvent)=>void)=>{
    listeners.add(listener);
    return ()=>{listeners.delete(listener);};
  };

  return {
    speak,
    speakScoped,
    stop,
    pause,
    resume,
    state:()=>state,
    active:()=>activeOwner===undefined?undefined:{id:activeOwner,voiceKey:activeVoiceKey},
    supported:()=>neuralAvailable||systemSupported,
    neuralSupported:()=>neuralAvailable,
    getVoices,
    selectVoice,
    selectedVoice:()=>selectedVoiceName??'',
    prepareVoice,
    subscribe,
  };
}
