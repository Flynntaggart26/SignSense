import {NEURAL_VOICES,VOICE_BASE,TTS_CACHE_NAME,findNeuralVoice,type NeuralVoiceDefinition} from './voices';
import {canUseNeural,createPiperClient,type PiperClient,type PiperProgress,type PiperStage} from './piper-client';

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
  voiceId:string;
  voiceKey:string;
  voiceName:string;
  stage:PiperStage;
  loaded?:number;
  total?:number;
  indeterminate?:boolean;
  percent?:number;
  chunk?:number;
  chunks?:number;
};
export type TtsNoticeEvent={type:'notice';message:string};
export type TtsDoneEvent={type:'done';voiceName:string};
export type TtsCatalogEvent={type:'catalog'};
export type TtsEvent=TtsProgressEvent|TtsNoticeEvent|TtsDoneEvent|TtsCatalogEvent;

type TtsOptions={onEvent?:(event:TtsEvent)=>void};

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
};

export function mountTts(options:TtsOptions={}){
  const synth=(window as any).speechSynthesis;
  const Utterance=(window as any).SpeechSynthesisUtterance;
  const piper:PiperClient|null=canUseNeural()?createPiperClient():null;
  const neuralAvailable=!!piper;
  let utterance:any|null=null;
  let state:TtsState='idle';
  let pendingText='';
  let systemSupported=false;
  let selectedVoiceName:string|null=neuralAvailable?NEURAL_VOICES[0].key:null;
  let voices:any[]=[];
  let active:NeuralSession|null=null;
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
  const notice=(message:string)=>{emit({type:'notice',message});};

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

  const pickSystemVoice=()=>{
    if(!voices.length)return undefined;
    if(selectedVoiceName){
      const key=selectedVoiceName.startsWith('system:')?selectedVoiceName.slice(7):selectedVoiceName;
      const chosen=voices.find(voice=>voice.name===key||voice.voiceURI===key);
      if(chosen)return chosen;
    }
    return sortedSystemVoices()[0];
  };

  const selectedNeuralVoice=():NeuralVoiceDefinition|undefined=>{
    if(!neuralAvailable)return undefined;
    if(!selectedVoiceName)return NEURAL_VOICES[0];
    if(!selectedVoiceName.startsWith('neural:'))return undefined;
    return findNeuralVoice(selectedVoiceName);
  };

  const emitProgress=(def:NeuralVoiceDefinition,progress:PiperProgress)=>{
    if(progress.stage==='ready')preparedNeural.add(def.id);
    emit({
      type:'progress',
      voiceId:def.id,
      voiceKey:def.key,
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

  const speakSystem=(text:string,onEnd?:()=>void)=>{
    if(!synth||!systemSupported){setState('error');return;}
    try{synth.cancel();}catch{}
    pendingText=text;
    utterance=new Utterance(text);
    utterance.lang='tr-TR';
    utterance.rate=1;
    utterance.pitch=1;
    utterance.volume=1;
    const voice=pickSystemVoice();
    if(voice){utterance.voice=voice;utterance.lang=voice.lang;}
    const current=utterance;
    current.onstart=()=>{if(utterance===current)setState('speaking');};
    current.onend=()=>{
      if(utterance!==current)return;
      setState('idle');
      utterance=null;
      pendingText='';
      emit({type:'done',voiceName:String(voice?.name??'Sistem sesi')});
      onEnd?.();
    };
    current.onerror=()=>{if(utterance===current){setState('error');utterance=null;}};
    try{synth.speak(utterance);setState('speaking');}catch{setState('error');utterance=null;}
  };

  const fallbackFromNeural=(session:NeuralSession,error?:Error)=>{
    if(active!==session)return;
    active=null;
    try{session.source?.stop();}catch{}
    const reason=error?.message?`: ${error.message}`:'';
    if(systemSupported){
      notice(`${session.voice.name} nöral sesi kullanılamadı${reason}. Sistem sesiyle okunuyor.`);
      if(session.context.state==='suspended')void session.context.resume().catch(()=>{});
      speakSystem(session.text,session.onEnd);
    }else{
      notice(`${session.voice.name} nöral sesi kullanılamadı${reason}.`);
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
          new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('tarayıcı sesi başlatmayı engelledi')),700)),
        ]);
      }
      if(context.state!=='running')throw new Error('tarayıcı sesi başlatmayı engelledi');
      if(active!==session||session.cancelled||session.paused){session.starting=false;return;}
      const buffer=context.createBuffer(1,session.pcm.length,session.sampleRate||22050);
      buffer.copyToChannel(new Float32Array(session.pcm),0);
      const source=context.createBufferSource();
      source.buffer=buffer;
      source.connect(context.destination);
      source.onended=()=>{
        if(active!==session)return;
        session.source=undefined;
        active=null;
        if(session.cancelled)return;
        setState('idle');
        pendingText='';
        emit({type:'done',voiceName:session.voice.name});
        session.onEnd?.();
      };
      session.source=source;
      session.starting=false;
      source.start();
      emit({
        type:'progress',
        voiceId:session.voice.id,
        voiceKey:session.voice.key,
        voiceName:session.voice.name,
        stage:'playing',
      });
    }catch(error){
      session.starting=false;
      if(active!==session||session.cancelled||session.paused)return;
      fallbackFromNeural(session,error instanceof Error?error:undefined);
    }
  };

  const startNeural=(def:NeuralVoiceDefinition,text:string,onEnd?:()=>void)=>{
    if(!piper){speakSystem(text,onEnd);return;}
    const context=getAudioContext();
    if(!context){
      if(systemSupported){
        notice(`${def.name} nöral sesi bu tarayıcıda başlatılamadı. Sistem sesiyle okunuyor.`);
        speakSystem(text,onEnd);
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
      text,
      onEnd,
      cancelled:false,
      paused:false,
      ready:false,
      starting:false,
      context,
    };
    active=session;
    setState('speaking');
    const handle=piper.synthesize(text,def.id,progress=>{
      if(active===session&&!session.cancelled)emitProgress(def,progress);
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

  const speak=(text:string,onEnd?:()=>void)=>{
    stop();
    const neural=selectedNeuralVoice();
    if(neural&&piper){
      startNeural(neural,text,onEnd);
      return;
    }
    if(systemSupported){speakSystem(text,onEnd);return;}
    setState('error');
  };

  const stop=()=>{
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
    pendingText='';
    setState('idle');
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
    if(pendingText&&!utterance){
      speakSystem(pendingText);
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
      description:'Tarayıcı sesi',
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
        const message=error instanceof Error?error.message:'bilinmeyen hata';
        notice(`${def.name} indirilemedi: ${message}`);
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
    stop,
    pause,
    resume,
    state:()=>state,
    supported:()=>neuralAvailable||systemSupported,
    getVoices,
    selectVoice,
    prepareVoice,
    subscribe,
  };
}
