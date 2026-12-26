import {t} from '../ui/strings';
export type PdfPage={page:number,text:string};

export function mountPdfTranscript(speak:(text:string,onEnd?:()=>void)=>void=()=>{}){
  let pages:PdfPage[]=[];
  let currentPage=0;
  let speaking=false;
  let autoReading=false;

  const setPages=(pageTexts:{page:number;text:string[]}[])=>{
    pages=pageTexts.map(p=>({page:p.page,text:p.text.join(' ')})).filter(p=>p.text.trim().length>0);
    currentPage=0;
    stopAuto();
  };

  const setSpeak=(fn:(text:string,onEnd?:()=>void)=>void)=>{speak=fn;};

  const stopAuto=()=>{autoReading=false;};

  const speakPage=()=>{
    if(!pages.length)return;
    speaking=true;
    const page=pages[currentPage];
    const text=t(`Page ${page.page}. ${page.text}`,`Sayfa ${page.page}. ${page.text}`);
    if(autoReading){
      speak(text,()=>{
        if(!autoReading)return;
        currentPage=(currentPage+1)%pages.length;
        if(currentPage===0){stopAuto();speaking=false;return;}
        speakPage();
      });
    }else{
      speak(text);
    }
  };

  const readCurrent=()=>{
    if(!pages.length)return;
    stopAuto();
    speakPage();
  };

  const readAll=()=>{
    if(!pages.length)return;
    stopAuto();
    autoReading=true;
    speakPage();
  };

  const next=()=>{
    if(!pages.length)return;
    stopAuto();
    currentPage=(currentPage+1)%pages.length;
    readCurrent();
  };

  const prev=()=>{
    if(!pages.length)return;
    stopAuto();
    currentPage=(currentPage-1+pages.length)%pages.length;
    readCurrent();
  };

  const stop=()=>{
    stopAuto();
    speaking=false;
  };

  const pause=()=>{
    speaking=false;
    stopAuto();
  };

  const resume=()=>{
    if(!pages.length)return;
    readCurrent();
  };

  const state=()=>speaking?'speaking':'idle';

  const getPageCount=()=>pages.length;
  const getCurrentPage=()=>currentPage;

  return {setPages,setSpeak,readCurrent,readAll,next,prev,stop,pause,resume,state,getPageCount,getCurrentPage,stopAuto};
}
