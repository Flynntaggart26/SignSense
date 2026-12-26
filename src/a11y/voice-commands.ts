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

// Fold Turkish letters so "başlat" and "baslat" (and common recognizer output)
// resolve to the same command regardless of casing or diacritics.
export const foldCommandText=(text:string):string=>text
  .toLocaleLowerCase('tr')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'')
  .replace(/ı/g,'i')
  .replace(/\s+/g,' ')
  .trim();

const hasPhrase=(folded:string,phrase:string)=>{
  const escaped=phrase.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(folded);
};

// Longer phrases are checked before their shorter prefixes inside each intent,
// and whole words only, so "durak" or "gerilim" never trigger an action.
const COMMANDS:Array<[VoiceCommand,string[]]>=[
  ['resume',['devam et','devam','resume','baslat','continue']],
  ['next',['ileri','next','sonraki']],
  ['back',['geri','back','onceki','previous']],
  ['pause',['duraklat','pause','durdur','dur']],
  ['transcript',['transkript','transcript','okunus']],
  ['close',['kapat','close','kapa']],
];

export function parseVoiceCommand(text:string):VoiceCommand{
  const folded=foldCommandText(text);
  if(!folded)return 'unknown';
  for(const [command,phrases] of COMMANDS){
    if(phrases.some(phrase=>hasPhrase(folded,phrase)))return command;
  }
  return 'unknown';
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
      const candidate=new SpeechCtor();
      // Commands must stay on the device. Browsers that expose only network
      // recognition (or cannot guarantee local processing) stay off.
      if('processLocally' in candidate){
        try{candidate.processLocally=true;}catch{}
      }
      if(candidate.processLocally===true){
        recognition=candidate;
        supported=true;
      }
    }catch{
      supported=false;
      recognition=null;
    }
  }

  const start=()=>{
    if(!recognition||listening||!supported)return;
    try{
      recognition.processLocally=true;
      if(recognition.processLocally!==true){supported=false;recognition=null;return;}
    }catch{supported=false;recognition=null;return;}
    listening=true;
    recognition.lang='tr-TR';
    recognition.continuous=false;
    recognition.interimResults=false;
    recognition.onresult=(event:any)=>{
      const text=event.results?.[0]?.[0]?.transcript??'';
      const cmd=parseVoiceCommand(text);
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

  return {start,stop,supported,active:()=>listening,parse:parseVoiceCommand};
}
