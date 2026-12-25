import {mountStudy,type Command} from './study';
import {start} from './camera';
import {features,gate,type Point,type Label} from './gesture';
import {csv,trialCapture,type Trial} from './collect';
import {canRunLive,dispatchLive,predict,type Model} from './predict';
import {replay} from './replay';
import {openTour} from './tour';
import './style.css';
import {installMode} from './graph/mode';
import {mountGraph} from './graph/GraphModePanel';

const dispatch:(command:Command)=>void=mountStudy(document.querySelector<HTMLElement>('#app')!);
const app=document.querySelector<HTMLElement>('#app')!;
const mode=installMode(app);
const graphPanel=app.querySelector<HTMLElement>('#graph-panel')!;
const graph=mountGraph(graphPanel);
let wasGraph=false;
const syncGraph=()=>{const active=mode.get()==='GRAPH_MODE';if(active&&!wasGraph)graph.enter();if(!active&&wasGraph)graph.leave();wasGraph=active};
app.addEventListener('click',()=>queueMicrotask(syncGraph));
app.addEventListener('graph-toggle',()=>{mode.set(mode.get()==='READING_MODE'?'GRAPH_MODE':'READING_MODE');syncGraph()});
const controls=document.querySelector<HTMLElement>('#assist-controls');
if(controls){
 const panel=document.createElement('section');panel.className='camera-panel';
 panel.innerHTML='<div class="camera-copy"><div class="camera-heading"><span class="camera-icon" aria-hidden="true">✳</span><div><strong>Optional hand control</strong><span id="camera-state" role="status">Camera off · video stays on this device</span></div></div><span id="live-state" role="status">Loading local classifier…</span><span id="pose-state"><span>Pose: —</span> <span>Confidence: —</span> <span>Dwell: 0%</span></span><span id="perf-state">Results/s: — · skipped: 0 · p50/p95: —</span></div><div class="camera-actions"><button id="camera-start" type="button">Start camera</button><button id="camera-stop" type="button" hidden>Stop camera</button><button id="gesture-pause" type="button" disabled>Resume gestures</button><label class="dwell-control">Dwell <input id="dwell" type="range" min="250" max="1000" step="50" value="400" disabled><output id="dwell-value">400 ms</output></label></div><div class="preview" hidden><video id="camera-video" muted playsinline></video><canvas id="camera-overlay"></canvas></div>';
 controls.append(panel);
 const collection=document.createElement('section');collection.className='collection-panel';collection.hidden=true;collection.innerHTML='<div class="collection-head"><div><p class="eyebrow">LOCAL DATASET</p><strong>Collect hand-shape trials</strong></div><button type="button" id="collect-close">Close</button></div><p>Each sample is a normalized 63-value landmark vector. Nothing is saved until you download it.</p><div class="collection-controls"><label>Session <select id="collect-session"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></label><label>Pose <select id="collect-label"><option>neutral</option><option>point</option><option>fist</option><option>palm</option><option>pinch</option></select></label><button id="collect-capture" type="button" aria-label="Capture trial">Capture one trial</button><button id="collect-download" type="button" disabled>Download CSV</button><button id="collect-clear" type="button">Clear</button></div><p id="collect-status" role="status">0 of 75 trials</p>';controls.append(collection);
 const collectToggle=document.createElement('button');collectToggle.id='collect-open';collectToggle.type='button';collectToggle.setAttribute('aria-label','Collect trials');collectToggle.textContent='Collect local trials';panel.append(collectToggle);
 let session:ReturnType<typeof start>|undefined;
 const state=document.querySelector<HTMLElement>('#camera-state')!,startButton=document.querySelector<HTMLButtonElement>('#camera-start')!,stopButton=document.querySelector<HTMLButtonElement>('#camera-stop')!,preview=document.querySelector<HTMLElement>('.preview')!,video=document.querySelector<HTMLVideoElement>('#camera-video')!,canvas=document.querySelector<HTMLCanvasElement>('#camera-overlay')!;
 function showPose(pose:string,confidence:string,dwell:string){
  const chips=poseState.children;
  chips[0].textContent='Pose: '+pose;
  chips[1].textContent='Confidence: '+confidence;
  chips[2].textContent='Dwell: '+dwell;
 }
 const liveState=document.querySelector<HTMLElement>('#live-state')!,poseState=document.querySelector<HTMLElement>('#pose-state')!,perfState=document.querySelector<HTMLElement>('#perf-state')!,pauseButton=document.querySelector<HTMLButtonElement>('#gesture-pause')!,dwellInput=document.querySelector<HTMLInputElement>('#dwell')!,dwellValue=document.querySelector<HTMLOutputElement>('#dwell-value')!;
 let classifier:Model|null=null,paused=true,progress=0,perfStart=performance.now(),resultTimes:number[]=[],skippedTimes:number[]=[],latencies:{at:number;value:number}[]=[],metricsTimer:number|undefined;
 const gestureGate=()=>gate(Number(dwellInput.value),fraction=>{progress=fraction;});let gateNow=gestureGate();
 const resetGate=()=>{gateNow=gestureGate();progress=0;showPose('—','—','0%');};
 let demoGate=gate(400),demoCancel:(()=>void)|undefined,demoTimer:number|undefined,demoActive=false,demoRunId=0,tour:ReturnType<typeof openTour>|undefined;const demoState=document.querySelector<HTMLElement>('#demo-state')!,demoStart=document.querySelector<HTMLButtonElement>('#demo-start')!,demoStop=document.querySelector<HTMLButtonElement>('#demo-stop')!;const tourStatus=document.createElement('p'),tourStop=document.createElement('button');tourStatus.id='tour-status';tourStatus.setAttribute('role','status');tourStop.id='tour-stop';tourStop.textContent='Stop preview';tourStop.hidden=true;document.querySelector('#app')!.append(tourStatus,tourStop);
 const updateMetrics=()=>{if(!session||!Number.isFinite(perfStart))return;const now=performance.now(),cutoff=now-60000;resultTimes=resultTimes.filter(t=>t>=cutoff);skippedTimes=skippedTimes.filter(t=>t>=cutoff);latencies=latencies.filter(v=>v.at>=cutoff);if(now<perfStart)return;const ordered=latencies.map(v=>v.value).sort((a,b)=>a-b),p=(q:number)=>ordered[Math.min(ordered.length-1,Math.floor((ordered.length-1)*q))]??0,duration=Math.max(1,Math.min(60,(now-perfStart)/1000));perfState.textContent=`Results/s: ${(resultTimes.length/duration).toFixed(1)} · skipped: ${skippedTimes.length} · p50/p95: ${ordered.length ? p(.5).toFixed(0) + "/" + p(.95).toFixed(0) + " ms" : "—"}`;};
 pauseButton.onclick=()=>{paused=!paused;liveState.textContent=paused?'Local model ready · live gestures paused':'Local model ready · live gestures enabled';pauseButton.textContent=paused?'Resume gestures':'Pause gestures';resetGate();};
 dwellInput.oninput=()=>{dwellValue.value=`${dwellInput.value} ms`;resetGate();};
 void fetch(new URL('model.json',document.baseURI)).then(response=>{if(!response.ok)throw new Error('No trained model is available');return response.json() as Promise<Model>;}).then(model=>{predict(model,Array(63).fill(0));classifier=model;liveState.textContent='Local model ready · live gestures paused';pauseButton.disabled=false;dwellInput.disabled=false;}).catch(()=>{liveState.textContent='Local model unavailable. Collect and evaluate real trials before using live gestures.';pauseButton.disabled=true;dwellInput.disabled=true;});
 document.querySelectorAll<HTMLElement>('nav .tab').forEach(tab=>tab.addEventListener('click',resetGate));
 const finishDemo=(complete:boolean)=>{demoRunId++;demoCancel?.();demoCancel=undefined;if(demoTimer!==undefined)window.clearTimeout(demoTimer);demoTimer=undefined;demoGate=gate(400);demoActive=false;startButton.disabled=false;collectToggle.disabled=false;document.querySelector<HTMLVideoElement>('video.lesson')?.pause();resetGate();tour?.close();tour=undefined;demoStart.hidden=false;demoStop.hidden=true;tourStop.hidden=true;tourStatus.textContent=complete?'Demo complete':'Demo is simulated; it never uses the camera.';};
 demoStart.onclick=()=>{if(!collection.hidden){demoState.hidden=false;demoState.textContent='Close collection before starting the demo.';return;}finishDemo(false);stop();const run=demoRunId;const lecture=document.querySelector<HTMLVideoElement>('video.lesson');void lecture?.play().then(()=>{lecture.pause();lecture.currentTime=0;}).catch(()=>{});tour=openTour(document.querySelector<HTMLElement>('#app')!);demoGate=gate(400);demoActive=true;startButton.disabled=true;collectToggle.disabled=true;tourStatus.textContent='Preparing demo · simulation only · camera off';tourStop.hidden=false;void tour.ready.then(restored=>{if(!demoActive||run!==demoRunId)return;if(!restored){finishDemo(false);tourStatus.textContent='Demo could not restore the bundled handout. Try again.';return;}tourStatus.textContent='Demo running · simulated gestures · camera off';demoCancel=replay((pose,points,ms)=>{draw(points,points,ms);const command=demoGate({label:pose,score:1},ms);if(command)tour?.dispatch(command);},tab=>document.querySelector<HTMLElement>(`#tour-sample [data-tab="${tab}"]`)?.click());demoTimer=window.setTimeout(()=>finishDemo(true),30000);});};
 demoStop.onclick=()=>finishDemo(false);tourStop.onclick=()=>finishDemo(false);

 let generation = 0;
 let rows: Trial[] = [];
 const draw = (image: Point[], world: Point[], ms: number, cameraGeneration?: number) => {
   if (cameraGeneration !== undefined && cameraGeneration !== generation) return;
   const latestFeatures = features(world);
   const ctx = canvas.getContext('2d')!;
   if (video.srcObject && cameraGeneration !== undefined) {
     canvas.dataset.frames = String(Number(canvas.dataset.frames || 0) + 1);
     trials.observe(cameraGeneration, ms, latestFeatures);
   }
   const now=performance.now();if(video.srcObject&&ms>=perfStart){resultTimes.push(now);latencies.push({at:now,value:Math.max(0,now-ms)});}const enabled=canRunLive(!!classifier,paused,collection.hidden&&!demoActive&&mode.get()==='READING_MODE');const prediction=dispatchLive(classifier,latestFeatures,ms,now,enabled,gateNow,command=>mode.read(()=>dispatch(command)));showPose(prediction?.label??'—',prediction?(prediction.score*100).toFixed(0)+'%':'—',(progress*100).toFixed(0)+'%');canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#6ae0a7';ctx.lineWidth=3;const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];for(const [a,b] of links)if(image[a]&&image[b]){ctx.beginPath();ctx.moveTo(image[a].x*canvas.width,image[a].y*canvas.height);ctx.lineTo(image[b].x*canvas.width,image[b].y*canvas.height);ctx.stroke();}ctx.fillStyle='#f2c45a';for(const p of image){ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,5,0,Math.PI*2);ctx.fill();}};
 const stop=()=>{cancelCapture();session?.stop();generation++;session=undefined;if(metricsTimer!==undefined)window.clearInterval(metricsTimer);metricsTimer=undefined;preview.hidden=true;startButton.hidden=false;startButton.disabled=demoActive;stopButton.hidden=true;state.textContent='Camera off · video stays on this device';perfState.textContent='Results/s: — · skipped: 0 · p50/p95: —';resetGate();};
 document.querySelector('#app')?.addEventListener('switch-start',stop);
 startButton.onclick=()=>{if(demoActive||session)return;cancelCapture();const run=++generation;startButton.hidden=true;stopButton.hidden=false;state.textContent='Waiting for camera permission…';preview.hidden=false;canvas.dataset.frames='0';resultTimes=[];skippedTimes=[];latencies=[];perfStart=Infinity;let current:ReturnType<typeof start>;current=start(video,(image,world,ms)=>draw(image,world,ms,run),undefined,()=>{if(session===current){stop();state.textContent='Camera processing stopped. You can retry or use buttons and keys.';}},()=>{if(performance.now()>=perfStart)skippedTimes.push(performance.now());});session=current;void current.ready.then(()=>{if(session===current){perfStart=performance.now()+5000;metricsTimer=window.setInterval(updateMetrics,1000);state.textContent='Camera on · one hand';}}).catch(error=>{if(session===current){stop();state.textContent=`Camera unavailable: ${error instanceof Error?error.message:'permission denied'}. You can still use buttons and keys.`;}});};
 stopButton.onclick=stop;
 const sessionSelect=document.querySelector<HTMLSelectElement>('#collect-session')!,labelSelect=document.querySelector<HTMLSelectElement>('#collect-label')!,capture=document.querySelector<HTMLButtonElement>('#collect-capture')!,download=document.querySelector<HTMLButtonElement>('#collect-download')!,collectStatus=document.querySelector<HTMLElement>('#collect-status')!;
 const updateCollection=()=>{const sessionNumber=Number(sessionSelect.value),n=rows.filter(r=>r.session===sessionNumber).length;collectStatus.textContent=`Session ${sessionNumber}: ${n}/75 trials · ${labelSelect.value}: ${rows.filter(r=>r.session===sessionNumber&&r.label===labelSelect.value).length}/15`;download.disabled=!rows.length;};
 const setCollectMode=(active:boolean)=>{const app=document.querySelector<HTMLElement>('#app')!;app.dataset.collecting=String(active);resetGate();for(const selector of ['#back','#next','#flip','#mark'])document.querySelector<HTMLButtonElement>(selector)!.disabled=active||(selector==='#mark'&&app.dataset.markable==='false');};

 const trials = trialCapture(row => {
   rows.push(row);
   capture.disabled = false;
   updateCollection();
 }, phase => {
   capture.disabled = phase !== 'expired';
   collectStatus.textContent = {
     countdown: 'Hold the pose… capturing in 3 seconds',
     waiting: 'Waiting for a fresh reliable hand frame…',
     expired: 'No fresh reliable hand frame. Try again.'
   }[phase];
 });
 const cancelCapture = () => {
   trials.cancel();
   capture.disabled = false;
   updateCollection();
 };
 const exitCollection=()=>{cancelCapture();rows=[];collection.hidden=true;setCollectMode(false);updateCollection();};
 document.querySelector<HTMLButtonElement>('#collect-open')!.onclick=()=>{collection.hidden=false;setCollectMode(true);};document.querySelector<HTMLButtonElement>('#collect-close')!.onclick=exitCollection;sessionSelect.onchange=updateCollection;labelSelect.onchange=updateCollection;
 capture.onclick=()=>{const sessionNumber=Number(sessionSelect.value),label=labelSelect.value as Label,trial=rows.filter(r=>r.session===sessionNumber).length+1;if(trial>75||rows.filter(r=>r.session===sessionNumber&&r.label===label).length>=15){collectStatus.textContent='That session already has 15 trials for this pose.';return;}if (!session || !video.srcObject) {
   collectStatus.textContent = 'Start the camera before capturing a trial.';
   return;
 }
 trials.begin({session:sessionNumber,trial,label},generation);
 };
 document.querySelector<HTMLButtonElement>('#collect-download')!.onclick=()=>{if(!rows.length)return;const blob=new Blob([csv(rows)],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='signsense-trials.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),0);};document.querySelector<HTMLButtonElement>('#collect-clear')!.onclick=()=>{cancelCapture();rows=[];updateCollection();};window.addEventListener('pagehide',()=>{cancelCapture();rows=[];});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',stop);
}
import {mountDesk} from './desk';
import {mountStudio} from './studio';
import {mountA11yManager,getA11y,setA11y,neuralLanguageLabel} from './a11y/index';
import './prism.css';
import './modern.css';
import './display.css';
import './a11y/a11y.css';
const q=<T extends HTMLElement>(s:string)=>app.querySelector<T>(s)!;
const clickControl=(studySelector:string,graphSelector:string)=>{
  const selector=app.dataset.mode==='GRAPH_MODE'?graphSelector:studySelector;
  const b=q<HTMLButtonElement>(selector);if(b&&!b.disabled)b.click();
};
const a11y=mountA11yManager(app,{
  onNext:()=>clickControl('#next','#graph-next'),
  onBack:()=>clickControl('#back','#graph-prev'),
  onPause:()=>getA11y()?.tts.pause(),
  onResume:()=>getA11y()?.tts.resume(),
  onTranscript:()=>getA11y()?.pdf.readCurrent(),
});
setA11y(a11y);
const a11yOpen=document.createElement('button');
a11yOpen.type='button';a11yOpen.textContent='Erişilebilirlik';a11yOpen.className='access-open';
a11yOpen.setAttribute('aria-controls','a11y-panel');a11yOpen.setAttribute('aria-expanded','false');
const sidebar=app.querySelector<HTMLElement>('.sidebar');
if(sidebar)sidebar.append(a11yOpen);
const a11yPanel=document.createElement('section');
a11yPanel.id='a11y-panel';a11yPanel.className='a11y-panel';a11yPanel.hidden=true;
a11yPanel.setAttribute('aria-labelledby','a11y-title');
a11yPanel.innerHTML=`
<h2 id="a11y-title" tabindex="-1">Erişilebilirlik</h2>
<label class="a11y-check"><input id="a11y-voice-commands" type="checkbox"> Sesli komutlar</label>
<label class="a11y-check"><input id="a11y-auto-read" type="checkbox"> PDF açılınca otomatik oku</label>
<label class="a11y-field">Ses kütüphanesi <select id="a11y-voice-select" aria-describedby="a11y-voice-note"></select></label>
<p id="a11y-voice-note" class="a11y-hint">Nöral sesler cihazınızda üretilir. İndirilecek sesler ilk seçimde bir kez indirilir ve bu tarayıcıda saklanır.</p>
<div class="a11y-row"><button type="button" id="a11y-read-pdf">PDF sayfasını oku</button><button type="button" id="a11y-read-all-pdf">Tümünü oku</button></div>
<div class="a11y-row"><button type="button" id="a11y-pause">Duraklat</button><button type="button" id="a11y-resume">Devam</button><button type="button" id="a11y-stop">Durdur</button></div>
<p id="a11y-status" class="a11y-status" role="status" aria-live="polite"></p>
`;
app.append(a11yPanel);
const a11yStatus=a11yPanel.querySelector<HTMLElement>('#a11y-status')!;
const closeA11y=()=>{
  if(a11yPanel.hidden)return;
  a11yPanel.hidden=true;a11yOpen.setAttribute('aria-expanded','false');a11yOpen.focus({preventScroll:true});
};
a11yOpen.onclick=()=>{
  a11yPanel.hidden=!a11yPanel.hidden;
  a11yOpen.setAttribute('aria-expanded',String(!a11yPanel.hidden));
  if(!a11yPanel.hidden){
    a11yPanel.scrollIntoView?.({block:'nearest'});
    a11yPanel.querySelector<HTMLElement>('#a11y-title')?.focus({preventScroll:true});
  }
};
a11yPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeA11y();}});
const voiceChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-voice-commands')!;
if(!a11y.voice.supported){
  voiceChk.disabled=true;
  a11yStatus.textContent='Sesli komutlar bu tarayıcıda desteklenmiyor.';
}
voiceChk.onchange=()=>{
  if(voiceChk.checked){
    a11y.startVoice();
    a11yStatus.textContent=a11y.voice.active()?'Sesli komutlar dinleniyor.':'Sesli komutlar başlatılamadı.';
  }else{
    a11y.stopVoice();
    a11yStatus.textContent='Sesli komutlar durduruldu.';
  }
};
const autoReadChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-auto-read')!;
autoReadChk.checked=a11y.autoRead.enabled();
autoReadChk.onchange=()=>{
  a11y.autoRead.set(autoReadChk.checked);
  a11yStatus.textContent=autoReadChk.checked?'PDF açıldığında ilk sayfa otomatik okunacak.':'Otomatik okuma kapatıldı.';
};
const voiceSel=a11yPanel.querySelector<HTMLSelectElement>('#a11y-voice-select')!;
const refreshVoices=()=>{
  const previous=voiceSel.value;
  const voices=a11y.tts.getVoices();
  const groups:HTMLElement[]=[];
  const neural=voices.filter(v=>v.kind==='neural');
  const neuralGroups=new Map<string,HTMLOptGroupElement>();
  for(const v of neural){
    const language=neuralLanguageLabel(v.lang);
    let group=neuralGroups.get(language);
    if(!group){
      group=document.createElement('optgroup');group.label=`${language} nöral sesler`;
      neuralGroups.set(language,group);groups.push(group);
    }
    const o=document.createElement('option');o.value=v.name;
    const stateText=v.ready?'hazır':`ilk kullanımda ~${v.sizeMB} MB indirilir`;
    o.textContent=`${v.label} — nöral (${stateText})`;
    group.append(o);
  }
  const system=voices.filter(v=>v.kind==='system');
  if(system.length){
    const group=document.createElement('optgroup');group.label='Tarayıcı sesleri';
    for(const v of system){
      const o=document.createElement('option');o.value=v.name;o.textContent=`${v.label}${v.local?' (yerel)':''} [${v.lang}]`;group.append(o);
    }
    groups.push(group);
  }
  voiceSel.replaceChildren(...groups);
  if(previous&&voices.some(v=>v.name===previous))voiceSel.value=previous;
  else if(voices.length)voiceSel.value=voices[0].name;
  else voiceSel.value='';
  voiceSel.disabled=!voices.length;
};
let progressKey='',progressStep=-1;
const announceProgress=(key:string,percent:number|undefined,text:(value?:number)=>string)=>{
  if(percent===undefined){
    if(progressKey!==key||progressStep!==-1){progressKey=key;progressStep=-1;a11yStatus.textContent=text();}
    return;
  }
  const step=Math.floor(Math.max(0,Math.min(100,percent))/10);
  if(progressKey!==key||step!==progressStep){
    progressKey=key;progressStep=step;
    a11yStatus.textContent=text(step*10);
  }
};
a11y.tts.subscribe(event=>{
  if(event.type==='catalog'){refreshVoices();return;}
  if(event.type==='notice'){progressKey='';progressStep=-1;a11yStatus.textContent=event.message;return;}
  if(event.type==='done'){progressKey='';progressStep=-1;a11yStatus.textContent='Okuma tamamlandı.';return;}
  if(event.stage==='downloading'){
    announceProgress(`downloading:${event.voiceId}`,event.percent,value=>`${event.voiceName} indiriliyor… %${value??0}`);
  }else if(event.stage==='loading'){
    announceProgress(`loading:${event.voiceId}`,event.percent,value=>value===undefined?`${event.voiceName} yükleniyor…`:`${event.voiceName} yükleniyor… %${value}`);
  }else if(event.stage==='synthesizing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=`${event.voiceName} seslendiriyor…${event.chunks&&event.chunks>1?` (${event.chunk}/${event.chunks})`:''}`;
  }else if(event.stage==='playing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=`${event.voiceName} okuyor…`;
  }else if(event.stage==='ready'){
    refreshVoices();
  }
});
if(a11y.tts.supported()){
  refreshVoices();
  const synth=(window as any).speechSynthesis;
  synth?.addEventListener?.('voiceschanged',refreshVoices);
}else{
  voiceSel.disabled=true;
  a11yStatus.textContent='Bu tarayıcıda sesli okuma desteği yok.';
}
voiceSel.onchange=()=>{
  const selected=voiceSel.value;
  a11y.tts.selectVoice(selected);
  const voice=a11y.tts.getVoices().find(v=>v.name===selected);
  if(!voice)return;
  if(voice.kind==='neural'){
    if(voice.ready){a11yStatus.textContent=`${voice.label} seçildi (nöral ses).`;}
    else{
      a11yStatus.textContent=`${voice.label} indiriliyor…`;
      void a11y.tts.prepareVoice(selected).then(ok=>{
        refreshVoices();
        if(ok&&voiceSel.value===selected)a11yStatus.textContent=`${voice.label} indirildi ve hazır.`;
      });
    }
  }else{
    a11yStatus.textContent=`${voice.label} seçildi.`;
  }
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-pdf')!.onclick=()=>{
  a11y.pdf.readCurrent();
  a11yStatus.textContent=a11y.pdf.getPageCount()?'Geçerli PDF sayfası okunuyor.':'Okunacak PDF metni yok.';
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-all-pdf')!.onclick=()=>{
  a11y.pdf.readAll();
  a11yStatus.textContent=a11y.pdf.getPageCount()?`${a11y.pdf.getPageCount()} sayfa okunuyor.`:'Okunacak PDF metni yok.';
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-pause')!.onclick=()=>{a11y.tts.pause();a11yStatus.textContent='Okuma duraklatıldı.';};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-resume')!.onclick=()=>{a11y.tts.resume();a11yStatus.textContent='Okuma sürdürülüyor.';};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-stop')!.onclick=()=>{a11y.tts.stop();a11y.pdf.stop();a11yStatus.textContent='Okuma durduruldu.';};
mountDesk(app,dispatch);
mountStudio(app);
export {dispatch,a11y};

