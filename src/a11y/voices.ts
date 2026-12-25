export const VOICE_BASE='https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';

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
  {
    id:'tr_TR-fettah-medium',
    key:'neural:tr_TR-fettah-medium',
    name:'Fettah',
    lang:'tr-TR',
    description:'Türkçe, nöral, ilk kullanımda indirilir',
    bundled:false,
    remoteBase:'tr/tr_TR/fettah/medium/tr_TR-fettah-medium',
    sizeBytes:63201294,
    license:'CC0',
  },
  {
    id:'en_US-bryce-medium',
    key:'neural:en_US-bryce-medium',
    name:'Bryce',
    lang:'en-US',
    description:'İngilizce, nöral, ilk kullanımda indirilir',
    bundled:false,
    remoteBase:'en/en_US/bryce/medium/en_US-bryce-medium',
    sizeBytes:63531379,
    license:'Kamu malı',
  },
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
