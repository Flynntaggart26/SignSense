export type VoiceCommand='next'|'back'|'pause'|'resume'|'transcript'|'close'|'unknown';

export interface VoiceCommandHandlers{
  onNext?:()=>void;
  onBack?:()=>void;
  onPause?:()=>void;
  onResume?:()=>void;
  onTranscript?:()=>void;
  onClose?:()=>void;
  onUnknown?:(text:string)=>void;
}

export function mountVoiceCommands(handlers:VoiceCommandHandlers={}):{
  start:()=>void;
  stop:()=>void;
  supported:boolean;
  active:()=>boolean;
  parse:(text:string)=>VoiceCommand;
}{
  const SpeechCtor=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
  let recognition:any=null;
  let listening=false;
  let supported=false;

  if(SpeechCtor){
    try{
      recognition=new SpeechCtor();
      recognition.lang='tr-TR';
      recognition.continuous=false;
      recognition.interimResults=false;
      supported=true;
    }catch{
      supported=false;
    }
  }

  const parse=(text:string):VoiceCommand=>{
    const t=text.toLowerCase().trim();
    if(t.includes('devam et')||t.includes('resume')||t.includes('başlat')||t.includes('baslat'))return 'resume';
    if(t.includes('ileri')||t.includes('next')||t.includes('devam'))return 'next';
    if(t.includes('geri')||t.includes('back')||t.includes('önceki')||t.includes('onceki'))return 'back';
    if(t.includes('duraklat')||t.includes('pause')||t.includes('dur'))return 'pause';
    if(t.includes('transkript')||t.includes('transcript')||t.includes('okunuş')||t.includes('okunus'))return 'transcript';
    if(t.includes('kapat')||t.includes('close')||t.includes('kapa'))return 'close';
    return 'unknown';
  };

  const start=()=>{
    if(!recognition||listening||!supported)return;
    listening=true;
    recognition.onresult=(event:any)=>{
      const text=event.results[0][0].transcript;
      const cmd=parse(text);
      switch(cmd){
        case 'next': handlers.onNext?.();break;
        case 'back': handlers.onBack?.();break;
        case 'pause': handlers.onPause?.();break;
        case 'resume': handlers.onResume?.();break;
        case 'transcript': handlers.onTranscript?.();break;
        case 'close': handlers.onClose?.();break;
        default: handlers.onUnknown?.(text);break;
      }
    };
    recognition.onerror=()=>{listening=false;};
    recognition.onend=()=>{listening=false;};
    try{recognition.start();}catch{listening=false;}
  };

  const stop=()=>{
    if(!recognition)return;
    listening=false;
    try{recognition.stop();}catch{}
  };

  return {start,stop,supported,active:()=>listening,parse};
}
