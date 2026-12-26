import {parseDesmosData,spokenMath} from './voiceMath';
import {NEURAL_VOICES,findNeuralVoice} from '../a11y/voices';
import {getA11y} from '../a11y/index';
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
 let neuralOff:(()=>void)|undefined;
 let neuralSpeaking=false;
 const turkish=()=>lang.value==='tr-TR';
 const localVoices=()=>(synth?.getVoices()??[]).filter(v=>v.localService&&v.lang.toLowerCase().startsWith(lang.value.slice(0,2)));
 const voiceOptions=()=> {
   const options:VoiceOption[]=[];
   for(const v of localVoices()){
     options.push({value:v.voiceURI,label:v.name.replace(/ - (English|Turkish|Türkçe)\b.*$/i,''),title:v.name});
   }
   const prefix=lang.value.slice(0,2);
   for(const def of NEURAL_VOICES){
     if(!def.lang.toLowerCase().startsWith(prefix))continue;
     options.push({value:def.key,label:def.name,title:def.description??def.name,neural:true});
   }
   return options;
 };
 function refresh(){
   const options=voiceOptions(),previous=voices.value;
   const preferred=options.find(o=>o.value===previous)??options.find(o=>/natural|neural/i.test(o.label))??options.find(o=>/zira/i.test(o.label))??options.find(o=>!o.neural);
   voices.replaceChildren(...options.map(o=>new Option(o.label,o.value)));
   if(!preferred)voices.add(new Option('No local voice',''));
   q<HTMLButtonElement>('voice-preview').disabled=!preferred;
   if(preferred)voices.value=preferred.value;
   else voices.value='';
   voices.disabled=!preferred;
   status.textContent=!preferred?(turkish()?'Türkçe ses bulunamadı. Sistem ayarlarından Türkçe ses yükleyin.':'No local English voice installed.'):(preferred.neural?'Speech uses the selected voice model.':'Speech stays on this device.');
 }
 refresh();
 synth?.addEventListener('voiceschanged',refresh);
 function cancel(){
   const rec=recognition;recognition=undefined;if(rec)stop.disabled=true;rec?.abort();listen.textContent='Speak equation';
   if(speech){speech=undefined;synth.cancel();stop.disabled=true}
   if(neuralSpeaking){
     const a11y=getA11y();
     if(a11y)a11y.tts.stop();
     neuralSpeaking=false;
     if(neuralOff)neuralOff();
   }
 }
 const quiet=()=>q<HTMLInputElement>('mute').checked||q<HTMLInputElement>('quiet').checked||!Number(q<HTMLInputElement>('level').value);
 function say(text:string){
   cancel();
   if(quiet())return;
   const selected=voices.value;
   if(selected.startsWith('neural:')){
     const a11y=getA11y();
     const def=findNeuralVoice(selected);
     if(a11y&&def){
       a11y.tts.stop();
       a11y.tts.selectVoice(selected);
       const tts=a11y.tts;
       stop.disabled=false;
       neuralSpeaking=true;
       if(neuralOff)neuralOff();
       neuralOff=tts.subscribe((event)=>{if(event.type==='done'){stop.disabled=true;neuralSpeaking=false}});
       tts.speak(text);
       return;
     }
   }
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
   q('spoken-summary').textContent=text;
   say(text);
 }
 lang.onchange=()=>{cancel();refresh()};
 q('voice-preview').onclick=()=>{q('stop').click();say(turkish()?'Grafiği birlikte inceleyelim.':'Explore the curve from left to right.')};
 for(const id of ['mute','quiet','level'])for(const event of ['input','change'])q(id).addEventListener(event,()=>{if(quiet())cancel()});
 function apply(){
   try{
     const target=q<HTMLSelectElement>('speak-curve').value;
     q<HTMLInputElement>(target).value=spokenMath(typed.value,turkish()?'tr':'en');
     q('plot').click();
     status.textContent='Checking '+target+'(x)…';
   }catch(error){status.textContent=String(error)}
 }
 q('apply-spoken').onclick=apply;
 listen.onclick=()=>{
   if(recognition){cancel();status.textContent='Dictation stopped.';return}
   q('stop').click();
   const w=window as Window & {SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor};
   const Recognition=w.SpeechRecognition??w.webkitSpeechRecognition;
   const failed=()=>{cancel();status.textContent='Local recognition unavailable. Type the equation or use device dictation.';typed.focus()};
   try{
     if(!Recognition)return failed();
     const rec=new Recognition();
     if(!('processLocally' in rec))return failed();
     rec.processLocally=true;
     if(rec.processLocally!==true)return failed();
     recognition=rec;stop.disabled=false;rec.lang=lang.value;
     rec.onresult=e=>{if(recognition!==rec)return;typed.value=e.results[0][0].transcript;cancel();apply()};
     rec.onend=()=>{if(recognition===rec){recognition=undefined;stop.disabled=true;listen.textContent='Speak equation';status.textContent='Dictation ended.'}};
     rec.onerror=()=>{if(recognition===rec)failed()};
     listen.textContent='Stop dictation';status.textContent='Listening on this device…';rec.start();
   }catch{failed()}
 };
 function importData(value:string){
   try{
     const parsed=parseDesmosData(value);
     q<HTMLInputElement>('f').value=parsed.f;q<HTMLInputElement>('g').value=parsed.g??'';
     if(parsed.bounds)for(const [id,v] of Object.entries(parsed.bounds))q<HTMLInputElement>(id.toLowerCase()).value=String(v);
     q('plot').click();status.textContent='Checking Desmos expressions…';
   }catch(error){status.textContent='Desmos import failed. '+String(error)}
 }
 q('desmos-import').onclick=()=>importData(q<HTMLTextAreaElement>('desmos-json').value);
 let frame:HTMLIFrameElement|undefined;
 function disconnect(){frame?.remove();frame=undefined;q('desmos-connect').textContent='Connect official calculator'}
 // A separate opaque origin keeps the optional calculator away from reader and device data.
 q('desmos-connect').onclick=()=>{
   if(frame){disconnect();return}
   const input=q<HTMLInputElement>('desmos-key'),key=input.value.trim();
   if(!key){status.textContent='Enter your Desmos API key to connect.';return}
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
   q('desmos-connect').textContent='Disconnect calculator';q('desmos-connect').after(frame);
 };
 window.addEventListener('message',event=>{
   if(!frame?.contentWindow||event.source!==frame.contentWindow||event.data?.type!=='desmos-curves')return;
   importData(JSON.stringify(event.data));
 });
 return {summary,cancel,leave(){cancel();disconnect()}};
}
