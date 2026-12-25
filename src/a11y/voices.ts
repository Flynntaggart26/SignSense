export const VOICE_BASE='https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';
export const TTS_CACHE_NAME='signsense-tts-v1';

export type NeuralVoiceDefinition={
  id:string;
  key:string;
  name:string;
  lang:string;
  description:string;
  bundled:boolean;
  localBase?:string;
  remoteBase:string;
  sizeBytes:number;
  license:string;
};

export const NEURAL_LANGUAGE_LABELS:Record<string,string>={
  tr:'Türkçe',
  en:'İngilizce',
  de:'Almanca',
  es:'İspanyolca',
  fr:'Fransızca',
  pt:'Portekizce',
  ru:'Rusça',
  uk:'Ukraynaca',
  pl:'Lehçe',
  nl:'Felemenkçe',
  cs:'Çekçe',
  sk:'Slovakça',
  hu:'Macarca',
  sv:'İsveççe',
  no:'Norveççe',
  da:'Danca',
  fi:'Fince',
  ro:'Rumence',
  el:'Yunanca',
};

export const neuralLanguageLabel=(lang:string)=>{
  const code=lang.split('-')[0].toLowerCase();
  return NEURAL_LANGUAGE_LABELS[code]??code.toUpperCase();
};

type License='CC0'|'Kamu malı';

const remoteVoice=(id:string,name:string,sizeBytes:number,license:License):NeuralVoiceDefinition=>{
  const [locale,voice,quality]=id.split('-');
  const language=locale.split('_')[0];
  const lang=locale.replace('_','-');
  return {
    id,
    key:`neural:${id}`,
    name,
    lang,
    description:`${neuralLanguageLabel(lang)}, nöral, ilk kullanımda indirilir`,
    bundled:false,
    remoteBase:`${language}/${locale}/${voice}/${quality}/${id}`,
    sizeBytes,
    license,
  };
};

// Turkish first (the default), then English, then other languages. Remote voices
// are fetched from Hugging Face on first use and cached in the browser.
export const NEURAL_VOICES:NeuralVoiceDefinition[]=[
  {
    id:'tr_TR-fahrettin-medium',
    key:'neural:tr_TR-fahrettin-medium',
    name:'Fahrettin',
    lang:'tr-TR',
    description:'Türkçe, nöral, yerleşik',
    bundled:true,
    localBase:'voices/tr_TR-fahrettin-medium',
    remoteBase:'tr/tr_TR/fahrettin/medium/tr_TR-fahrettin-medium',
    sizeBytes:63201294,
    license:'CC0',
  },
  remoteVoice('tr_TR-fettah-medium','Fettah',63201294,'CC0'),
  remoteVoice('en_US-bryce-medium','Bryce',63531379,'Kamu malı'),
  remoteVoice('en_US-ljspeech-high','LJ Speech',114199011,'Kamu malı'),
  remoteVoice('en_US-kristin-medium','Kristin',63531379,'Kamu malı'),
  remoteVoice('en_US-joe-medium','Joe',63201294,'CC0'),
  remoteVoice('en_US-kathleen-low','Kathleen',63104526,'CC0'),
  remoteVoice('en_GB-cori-high','Cori',114219352,'Kamu malı'),
  remoteVoice('de_DE-thorsten-medium','Thorsten',63201294,'CC0'),
  remoteVoice('de_DE-kerstin-low','Kerstin',63104526,'CC0'),
  remoteVoice('es_ES-davefx-medium','DaveFX',63201294,'CC0'),
  remoteVoice('es_MX-ald-medium','ALD',63201294,'Kamu malı'),
  remoteVoice('es_ES-carlfm-x_low','Carlfm',28130791,'Kamu malı'),
  remoteVoice('fr_FR-gilles-low','Gilles',63104526,'CC0'),
  remoteVoice('pt_BR-faber-medium','Faber',63201294,'CC0'),
  remoteVoice('ru_RU-denis-medium','Denis',63201294,'CC0'),
  remoteVoice('ru_RU-dmitri-medium','Dmitri',63201294,'CC0'),
  remoteVoice('uk_UA-ukrainian_tts-medium','Ukrainian TTS',76735663,'CC0'),
  remoteVoice('pl_PL-gosia-medium','Gosia',63201294,'CC0'),
  remoteVoice('pl_PL-darkman-medium','Darkman',63201294,'CC0'),
  remoteVoice('nl_BE-nathalie-medium','Nathalie',63201294,'CC0'),
  remoteVoice('cs_CZ-jirka-medium','Jirka',63201294,'CC0'),
  remoteVoice('sk_SK-lili-medium','Lili',63201294,'CC0'),
  remoteVoice('hu_HU-anna-medium','Anna',63201294,'CC0'),
  remoteVoice('hu_HU-imre-medium','Imre',63201294,'CC0'),
  remoteVoice('sv_SE-nst-medium','NST',63104526,'CC0'),
  remoteVoice('no_NO-talesyntese-medium','Talesyntese',63201294,'CC0'),
  remoteVoice('da_DK-talesyntese-medium','Talesyntese',63201294,'CC0'),
  remoteVoice('fi_FI-harri-medium','Harri',63201294,'CC0'),
  remoteVoice('ro_RO-mihai-medium','Mihai',63201294,'CC0'),
  remoteVoice('el_GR-rapunzelina-low','Rapunzelina',63104526,'CC0'),
];

export const findNeuralVoice=(idOrKey:string)=>NEURAL_VOICES.find(v=>v.id===idOrKey||v.key===idOrKey);

export const splitTextIntoChunks=(text:string,maxLength=360):string[]=>{
  const trimmed=text.replace(/\s+/g,' ').trim();
  if(!trimmed)return [];
  if(trimmed.length<=maxLength)return [trimmed];
  const sentences=trimmed.match(/[^.!?…\n]+[.!?…]*\s*/g)??[trimmed];
  const chunks:string[]=[];
  let current='';
  const push=()=>{const value=current.trim();if(value)chunks.push(value);current='';};
  for(const sentence of sentences){
    if((current+sentence).length>maxLength)push();
    if(sentence.length>maxLength){
      let piece='';
      for(const word of sentence.trim().split(/\s+/)){
        if((piece?`${piece} ${word}`:word).length>maxLength){
          if(piece)chunks.push(piece);
          let rest=word;
          while(rest.length>maxLength){
            // Split an exceptionally long token at a safe boundary.
            chunks.push(rest.slice(0,maxLength));
            rest=rest.slice(maxLength);
          }
          piece=rest;
        }else{
          piece=piece?`${piece} ${word}`:word;
        }
      }
      current=piece;
    }else{
      current+=sentence;
    }
  }
  push();
  return chunks;
};
