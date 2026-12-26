import {parseDesmosData,spokenMath} from './voiceMath';
import {NEURAL_VOICES,findNeuralVoice} from '../a11y/voices';
import {getA11y} from '../a11y/index';
import type {TtsEvent} from '../a11y/tts';
import {canUseNeural} from '../a11y/piper-client';
import {t,getUiLang,onUiLangChange} from '../ui/strings';
import type {Plot,Curve} from './types';

interface VoiceOption{ value:string; label:string; title?:string; neural?:boolean }

interface LocalRecognition {
 processLocally:boolean;
 lang:string;
 start():void;
 abort():void;
 onresult:(event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void;
 onerror:()=>void;
 onend:()=>void;
}
type RecognitionConstructor=new()=>LocalRecognition;

export function mountGraphVoice(host:HTMLElement){
 const q=<T extends HTMLElement=HTMLElement>(id:string)=>host.querySelector<T>('#graph-'+id)!;
 const lang=q<HTMLSelectElement>('speak-language'), voices=q<HTMLSelectElement>('voice');
 const status=q('voice-status'), listen=q<HTMLButtonElement>('listen'), stop=q<HTMLButtonElement>('stop');
 const typed=q<HTMLInputElement>('spoken-text');
 const synth=window.speechSynthesis;
 let recognition:LocalRecognition|undefined, speech:SpeechSynthesisUtterance|undefined;
 let scoped:{id:number;cancel:()=>void}|undefined;
 let watchedVoice='';
 let ttsWatched=false;
 const turkish=()=>lang.value==='tr-TR';
 const localVoices=()=>(synth?.getVoices()??[]).filter(v=>v.localService&&v.lang.toLowerCase().startsWith(lang.value.slice(0,2)));
 const noVoiceText=()=>turkish()
   ?t('No local Turkish voice installed. Load a system voice or choose a neural model.','Türkçe için yerel ses yok. Bir sistem sesi yükleyin ya da nöral model seçin.')
   :t('No local English voice installed. Load a system voice or choose a neural model.','İngilizce için yerel ses yok. Bir sistem sesi yükleyin ya da nöral model seçin.');
 const syncStatusLang=()=>{status.lang=getUiLang();};
 syncStatusLang();
 onUiLangChange(()=>{syncStatusLang();refresh();});
 const readyNeural=()=>{
   const map=new Map<string,boolean>();
   const a11y=getA11y();
   if(!a11y)return map;
   for(const voice of a11y.tts.getVoices())if(voice.kind==='neural')map.set(voice.name,!!voice.ready);
   return map;
 };
 const voiceOptions=()=>{
   const options:VoiceOption[]=[];
   for(const v of localVoices()){
     options.push({value:v.voiceURI,label:v.name.replace(/ - (English|Turkish|Türkçe)\b.*$/i,''),title:v.name});
   }
   if(canUseNeural()){
     const prefix=lang.value.slice(0,2),ready=readyNeural();
     for(const def of NEURAL_VOICES){
       if(!def.lang.toLowerCase().startsWith(prefix))continue;
       const sizeMB=Math.round(def.sizeBytes/1024/1024);
       const isReady=def.bundled||ready.get(def.key)===true;
       const stateText=isReady?t('neural','nöral'):t(`neural, ~${sizeMB} MB download`,`nöral, ~${sizeMB} MB indirilir`);
       options.push({value:def.key,label:`${def.name} — ${stateText}`,title:def.description??def.name,neural:true});
     }
   }
   return options;
 };
 function idleStatus(){
   const selected=voices.value;
   if(!selected){status.textContent=noVoiceText();return;}
   if(selected.startsWith('neural:')){
     const def=findNeuralVoice(selected);
     const ready=!!def&&(def.bundled||readyNeural().get(selected)===true);
     const name=def?.name??t('Neural voice','Nöral ses');
     const sizeMB=def?Math.round(def.sizeBytes/1024/1024):0;
     status.textContent=ready
       ?t(`${name} is ready. Speech uses the selected voice model.`,`${name} hazır. Konuşma seçilen ses modelini kullanır.`)
       :t(`${name} downloads on first use (~${sizeMB} MB) and is cached in this browser.`,`${name} ilk kullanımda indirilir (~${sizeMB} MB) ve bu tarayıcıda saklanır.`);
     return;
   }
   status.textContent=t('Speech stays on this device.','Konuşma bu cihazda kalır.');
 }
 function refresh(){
   const options=voiceOptions(),previous=voices.value;
   // Keep system voices as the automatic default; neural models become active
   // only when the user explicitly selects one.
   const preferred=options.find(o=>o.value===previous)
     ??options.find(o=>!o.neural&&/natural|neural/i.test(o.label))
     ??options.find(o=>!o.neural&&/zira/i.test(o.label))
     ??options.find(o=>!o.neural);
   voices.replaceChildren(...options.map(o=>{
     const option=new Option(o.label,o.value);
     if(o.title)option.title=o.title;
     return option;
   }));
   if(!preferred)voices.add(new Option(t('No local voice','Yerel ses yok'),''));
   q<HTMLButtonElement>('voice-preview').disabled=!preferred;
   voices.disabled=!preferred;
   if(preferred)voices.value=preferred.value;
   else voices.value='';
   if(!scoped)idleStatus();
 }
 const onTtsEvent=(event:TtsEvent)=>{
   if(event.type==='progress'){
     if(scoped&&event.owner!==undefined&&event.owner!==scoped.id)return;
     if(event.voiceKey===watchedVoice){
       if(event.stage==='downloading'){
         status.textContent=t(`Downloading ${event.voiceName}… ${event.percent??0}%`,`${event.voiceName} indiriliyor… %${event.percent??0}`);
         return;
       }
       if(event.stage==='loading'){
         status.textContent=t(`Loading ${event.voiceName}…`,`${event.voiceName} yükleniyor…`);
         return;
       }
       if(event.stage==='ready'){
         watchedVoice='';
         refresh();
         return;
       }
     }
     if(scoped&&event.owner===scoped.id){
       if(event.stage==='synthesizing')status.textContent=t(`${event.voiceName} is preparing speech…`,`${event.voiceName} konuşmayı hazırlıyor…`);
       else if(event.stage==='playing')status.textContent=t(`Speaking with ${event.voiceName}.`,`${event.voiceName} ile konuşuyor.`);
     }
     return;
   }
   if(event.type==='notice'){
     if(scoped&&event.owner!==undefined&&event.owner!==scoped.id)return;
     status.textContent=event.message;
     return;
   }
   if(event.type==='done'){
     if(scoped&&event.owner===scoped.id){scoped=undefined;stop.disabled=true;idleStatus();}
     return;
   }
   if(event.type==='cancel'){
     if(scoped&&(event.owner===scoped.id||event.owner===undefined)){scoped=undefined;stop.disabled=true;}
     return;
   }
   if(event.type==='catalog')refresh();
 };
 function watchTts(){
   if(ttsWatched)return;
   const a11y=getA11y();
   if(!a11y)return;
   ttsWatched=true;
   a11y.tts.subscribe(onTtsEvent);
 }
 refresh();
 synth?.addEventListener('voiceschanged',refresh);
 host.querySelector<HTMLDetailsElement>('.graph-voice')?.addEventListener('toggle',()=>{watchTts();refresh();});
 function cancel(){
   const rec=recognition;recognition=undefined;if(rec)stop.disabled=true;rec?.abort();listen.textContent=t('Speak equation','Denklemi oku');
   if(speech){speech=undefined;synth.cancel();stop.disabled=true}
   if(scoped){const handle=scoped;scoped=undefined;handle.cancel();stop.disabled=true}
 }
 const quiet=()=>q<HTMLInputElement>('mute').checked||q<HTMLInputElement>('quiet').checked||!Number(q<HTMLInputElement>('level').value);
 function say(text:string){
   cancel();
   watchTts();
   if(quiet())return;
   const selected=voices.value;
   if(!selected)return;
   const a11y=getA11y();
   if(a11y){
     stop.disabled=false;
     scoped=a11y.tts.speakScoped(selected,text,{volume:Number(q<HTMLInputElement>('level').value)});
     return;
   }
   // Standalone fallback if the shared accessibility manager is not mounted.
   const voice=localVoices().find(v=>v.voiceURI===selected);
   if(!voice||!synth){refresh();return}
   const utterance=new SpeechSynthesisUtterance(text);
   utterance.lang=voice.lang;utterance.voice=voice;utterance.volume=Number(q<HTMLInputElement>('level').value);
   speech=utterance;stop.disabled=false;
   utterance.onend=utterance.onerror=()=>{if(speech===utterance){speech=undefined;stop.disabled=true}};
   synth.speak(utterance);
 }
 function summary(plot:Plot,curve:Curve){
   const b=plot.bounds;
   const points=plot.points.filter(p=>p.curve===curve&&p.x>=b.xMin&&p.x<=b.xMax&&p.y>=b.yMin&&p.y<=b.yMax);
   const tr=turkish(),number=(x:number)=>(Number(x.toFixed(3))||0).toLocaleString(tr?'tr-TR':'en-US');
   const lines=points.slice(0,24).map(p=>{
     if(p.kind==='root')return (tr?'Kök, x eşittir ':'Root at x ')+number(p.x);
     const label=p.kind==='min'?(tr?'En düşük nokta':'Minimum'):(tr?'En yüksek nokta':'Maximum');
     return label+', x '+number(p.x)+', y '+number(p.y);
   });
   if(!lines.length)lines.push(tr?'Bu aralıkta kök veya tepe noktası bulunamadı':'No roots or turning points detected in this view');
   if(points.length>24)lines.push(tr?'İlk 24 nokta okundu':'Showing the first 24 points');
   const text=(tr?'Tarama tamamlandı. ':'Scan complete. ')+lines.join('. ')+'.';
   const summaryEl=q('spoken-summary');
   summaryEl.lang=tr?'tr':'en';
   summaryEl.textContent=text;
   say(text);
 }
 lang.onchange=()=>{cancel();refresh()};
 voices.onchange=()=>{
   cancel();
   watchTts();
   watchedVoice='';
   idleStatus();
   const selected=voices.value;
   if(selected.startsWith('neural:')){
     const a11y=getA11y();
     const def=findNeuralVoice(selected);
     const ready=!!def&&(def.bundled||readyNeural().get(selected)===true);
     if(a11y&&!ready){
       watchedVoice=selected;
       void a11y.tts.prepareVoice(selected).then(ok=>{
         if(watchedVoice===selected&&ok){watchedVoice='';refresh();}
         else if(!ok){
           watchedVoice='';
           status.textContent=t(`${def?.name??'Neural voice'} could not be prepared.`,`${def?.name??'Nöral ses'} hazırlanamadı.`);
         }
       });
     }
   }
 };
 q('voice-preview').onclick=()=>{q('stop').click();say(turkish()?'Grafigi birlikte inceleyelim.':'Explore the curve from left to right.')};
 for(const id of ['mute','quiet','level'])for(const event of ['input','change'])q(id).addEventListener(event,()=>{if(quiet())cancel()});
 function apply(){
   try{
     const target=q<HTMLSelectElement>('speak-curve').value;
     q<HTMLInputElement>(target).value=spokenMath(typed.value,turkish()?'tr':'en');
     q('plot').click();
     status.textContent=t('Checking '+target+'(x).',target+'(x) kontrol ediliyor.');
   }catch(error){status.textContent=String(error)}
 }
 q('apply-spoken').onclick=apply;
 listen.onclick=()=>{
   if(recognition){cancel();status.textContent=t('Dictation stopped.','Dikte durduruldu.');return}
   q('stop').click();
   const w=window as Window & {SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor};
   const Recognition=w.SpeechRecognition??w.webkitSpeechRecognition;
   const failed=()=>{cancel();status.textContent=t('Local recognition unavailable. Type the equation or use device dictation.','Yerel tanıma kullanılamıyor. Denklemi yazın ya da cihaz diktesini kullanın.');typed.focus()};
   try{
     if(!Recognition)return failed();
     const rec=new Recognition();
     if(!('processLocally' in rec))return failed();
     rec.processLocally=true;
     if(rec.processLocally!==true)return failed();
     recognition=rec;stop.disabled=false;rec.lang=lang.value;
     rec.onresult=e=>{if(recognition!==rec)return;typed.value=e.results[0][0].transcript;cancel();apply()};
     rec.onend=()=>{if(recognition===rec){recognition=undefined;stop.disabled=true;listen.textContent=t('Speak equation','Denklemi oku');status.textContent=t('Dictation ended.','Dikte sona erdi.')}};
     rec.onerror=()=>{if(recognition===rec)failed()};
     listen.textContent=t('Stop dictation','Dikteyi durdur');status.textContent=t('Listening on this device.','Bu cihazda dinleniyor.');rec.start();
   }catch{failed()}
 };
 function importData(value:string){
   try{
     const parsed=parseDesmosData(value);
     q<HTMLInputElement>('f').value=parsed.f;q<HTMLInputElement>('g').value=parsed.g??'';
     if(parsed.bounds)for(const [id,v] of Object.entries(parsed.bounds))q<HTMLInputElement>(id.toLowerCase()).value=String(v);
     q('plot').click();status.textContent=t('Checking Desmos expressions.','Desmos ifadeleri kontrol ediliyor.');
   }catch(error){status.textContent=t('Desmos import failed. ','Desmos içe aktarımı başarısız. ')+String(error)}
 }
 q('desmos-import').onclick=()=>importData(q<HTMLTextAreaElement>('desmos-json').value);
 let frame:HTMLIFrameElement|undefined;
 function disconnect(){frame?.remove();frame=undefined;q('desmos-connect').textContent=t('Connect official calculator','Resmi hesaplayıcıya bağlan')}
 // A separate opaque origin keeps the optional calculator away from reader and device data.
 q('desmos-connect').onclick=()=>{
   if(frame){disconnect();return}
   const input=q<HTMLInputElement>('desmos-key'),key=input.value.trim();
   if(!key){status.textContent=t('Enter your Desmos API key to connect.','Bağlanmak için Desmos API anahtarınızı girin.');return}
   input.value='';
   frame=document.createElement('iframe');frame.title='Desmos graphing calculator';
   frame.sandbox.add('allow-scripts');frame.allow="camera 'none'; microphone 'none'";frame.referrerPolicy='no-referrer';
   frame.srcdoc=`<!doctype html><meta name="referrer" content="no-referrer">
     <button style="padding:10px" id="send" disabled>Import curves into SignSense</button><div id="plot" style="height:345px"></div>
     <script src="https://www.desmos.com/api/v1.11/calculator.js?apiKey=${encodeURIComponent(key)}"></script>
     <script>
       try {
        const calc=Desmos.GraphingCalculator(document.getElementById('plot'));
        const send=document.getElementById('send');send.disabled=false;
        send.onclick=()=>parent.postMessage({type:'desmos-curves',expressions:calc.getExpressions(),graphpaperBounds:{mathCoordinates:calc.graphpaperBounds.mathCoordinates}},'*');
       } catch {document.getElementById('plot').textContent='Calculator unavailable. Check your API key and connection.'}
     </script>`;
   q('desmos-connect').textContent=t('Disconnect calculator','Hesaplayıcı bağlantısını kes');q('desmos-connect').after(frame);
 };
 window.addEventListener('message',event=>{
   if(!frame?.contentWindow||event.source!==frame.contentWindow||event.data?.type!=='desmos-curves')return;
   importData(JSON.stringify(event.data));
 });
 return {summary,cancel,say(text:string){say(text)},language:()=>turkish()?'tr':'en',leave(){cancel();disconnect()}};
}
