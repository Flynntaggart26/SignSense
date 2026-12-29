import {mountStudy,type Command} from './study';
import {isResumeEnabled,setResumeEnabled} from './reading-position';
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
 panel.innerHTML='<div class="camera-copy"><div class="camera-heading"><span class="camera-icon" aria-hidden="true">✳</span><div><strong>'+t('Optional hand control','İsteğe bağlı el kontrolü')+'</strong><span id="camera-state" role="status">'+t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor')+'</span></div></div><span id="live-state" role="status">'+t('Loading local classifier…','Yerel sınıflandırıcı yükleniyor…')+'</span><span id="pose-state"><span>Pose: —</span> <span>Confidence: —</span> <span>Dwell: 0%</span></span><span id="perf-state">Results/s: — · skipped: 0 · p50/p95: —</span></div><div class="camera-actions"><button id="camera-start" type="button">'+t('Start camera','Kamerayı başlat')+'</button><button id="camera-stop" type="button" hidden>'+t('Stop camera','Kamerayı durdur')+'</button><button id="gesture-pause" type="button" disabled>'+t('Resume gestures','Hareketleri sürdür')+'</button><label class="dwell-control">'+t('Dwell','Durma süresi')+' <input id="dwell" type="range" min="250" max="1000" step="50" value="400" disabled><output id="dwell-value">400 ms</output></label></div><div class="preview" hidden><video id="camera-video" muted playsinline></video><canvas id="camera-overlay"></canvas></div>';
 controls.append(panel);
 const collection=document.createElement('section');collection.className='collection-panel';collection.hidden=true;collection.innerHTML='<div class="collection-head"><div><p class="eyebrow">'+t('LOCAL DATASET','YEREL VERİ SETİ')+'</p><strong>'+t('Collect hand-shape trials','El şekli örnekleri topla')+'</strong></div><button type="button" id="collect-close">'+t('Close','Kapat')+'</button></div><p>'+t('Each sample is a normalized 63-value landmark vector. Nothing is saved until you download it.','Her örnek normalize edilmiş 63-değerli bir vektördür. İndirene kadar hiçbir şey kaydedilmez.')+'</p><div class="collection-controls"><label>'+t('Session','Oturum')+' <select id="collect-session"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></label><label>'+t('Pose','Poz')+' <select id="collect-label"><option>'+t('neutral','nötr')+'</option><option>'+t('point','işaret')+'</option><option>'+t('fist','kapalık')+'</option><option>'+t('palm','palm')+'</option><option>'+t('pinch','pense')+'</option></select></label><button id="collect-capture" type="button" aria-label="'+t('Capture trial','Örnek yakala')+'">'+t('Capture one trial','Bir örnek yakala')+'</button><button id="collect-download" type="button" disabled>'+t('Download CSV','CSV indir')+'</button><button id="collect-clear" type="button">'+t('Clear','Temizle')+'</button></div><p id="collect-status" role="status">0 of 75 trials</p>';controls.append(collection);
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
 pauseButton.onclick=()=>{paused=!paused;liveState.textContent=paused?t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı'):t('Local model ready · live gestures enabled','Yerel model hazır · hareketler etkin');pauseButton.textContent=paused?t('Resume gestures','Hareketleri sürdür'):t('Pause gestures','Hareketleri duraklat');resetGate();};
 dwellInput.oninput=()=>{dwellValue.value=`${dwellInput.value} ms`;resetGate();};
 void fetch(new URL('model.json',document.baseURI)).then(response=>{if(!response.ok)throw new Error('No trained model is available');return response.json() as Promise<Model>;}).then(model=>{predict(model,Array(63).fill(0));classifier=model;liveState.textContent=t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı');pauseButton.disabled=false;dwellInput.disabled=false;}).catch(()=>{liveState.textContent=t('Local model unavailable. Collect and evaluate real trials before using live gestures.','Yerel model kullanılamıyor. Canlı hareketleri kullanmadan önce gerçek denemeleri toplayın ve değerlendirin.');pauseButton.disabled=true;dwellInput.disabled=true;startButton.disabled=true;startButton.textContent=t('Start camera (disabled — no model)','Kamerayı başlat (devre dışı — model yok)');startButton.setAttribute('aria-disabled','true');startButton.setAttribute('title',t('Collect at least one training session (5 sessions × 75 trials) in the Collect panel before enabling live gestures.','Canlı hareketleri etkinleştirmeden önce Collect panelinde en az bir oturum (5 oturum × 75 deneme) toplayın.'));});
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
 const stop=()=>{cancelCapture();session?.stop();generation++;session=undefined;if(metricsTimer!==undefined)window.clearInterval(metricsTimer);metricsTimer=undefined;preview.hidden=true;startButton.hidden=false;startButton.disabled=demoActive;stopButton.hidden=true;state.textContent=t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor');perfState.textContent='Results/s: — · skipped: 0 · p50/p95: —';resetGate();};
 document.querySelector('#app')?.addEventListener('switch-start',stop);
 startButton.onclick=()=>{if(demoActive||session)return;cancelCapture();const run=++generation;startButton.hidden=true;stopButton.hidden=false;state.textContent=t('Waiting for camera permission…','Kamera izni bekleniyor…');preview.hidden=false;canvas.dataset.frames='0';resultTimes=[];skippedTimes=[];latencies=[];perfStart=Infinity;let current:ReturnType<typeof start>;current=start(video,(image,world,ms)=>draw(image,world,ms,run),undefined,()=>{if(session===current){stop();state.textContent=t('Camera processing stopped. You can retry or use buttons and keys.','Kamera işlemi durduruldu. Tekrar deneyebilir veya düğmeleri ve tuşları kullanabilirsiniz.');}},()=>{if(performance.now()>=perfStart)skippedTimes.push(performance.now());});session=current;void current.ready.then(()=>{if(session===current){perfStart=performance.now()+5000;metricsTimer=window.setInterval(updateMetrics,1000);state.textContent=t('Camera on · one hand','Kamera açık · bir el');}}).catch(error=>{if(session===current){stop();state.textContent=t('Camera unavailable: {0}. You can still use buttons and keys.','Kamera kullanılamıyor: {0}. Düğmeleri ve tuşları kullanmaya devam edebilirsiniz.').replace('{0}',error instanceof Error?error.message:'izin reddedildi');}});};
 stopButton.onclick=stop;
 const sessionSelect=document.querySelector<HTMLSelectElement>('#collect-session')!,labelSelect=document.querySelector<HTMLSelectElement>('#collect-label')!,capture=document.querySelector<HTMLButtonElement>('#collect-capture')!,download=document.querySelector<HTMLButtonElement>('#collect-download')!,collectStatus=document.querySelector<HTMLElement>('#collect-status')!;
 const updateCollection=()=>{const sessionNumber=Number(sessionSelect.value),n=rows.filter(r=>r.session===sessionNumber).length;collectStatus.textContent=t('Session {session}: {n}/75 trials · {label}: {m}/15','Oturum {session}: {n}/75 deneme · {label}: {m}/15').replace('{session}',String(sessionNumber)).replace('{n}',String(n)).replace('{label}',labelSelect.value).replace('{m}',String(rows.filter(r=>r.session===sessionNumber&&r.label===labelSelect.value).length));download.disabled=!rows.length;};
 const setCollectMode=(active:boolean)=>{const app=document.querySelector<HTMLElement>('#app')!;app.dataset.collecting=String(active);resetGate();for(const selector of ['#back','#next','#flip','#mark'])document.querySelector<HTMLButtonElement>(selector)!.disabled=active||(selector==='#mark'&&app.dataset.markable==='false');};

 const trials = trialCapture(row => {
   rows.push(row);
   capture.disabled = false;
   updateCollection();
 }, phase => {
   capture.disabled = phase !== 'expired';
   collectStatus.textContent = {
     countdown: t('Hold the pose… capturing in 3 seconds','Pozu tutun… 3 saniyede yakalanıyor'),
     waiting: t('Waiting for a fresh reliable hand frame…','Yeni güvenli bir el karesi bekleniyor…'),
     expired: t('No fresh reliable hand frame. Try again.','Yeni güvenli bir el karesi yok. Tekrar deneyin.')
   }[phase];
 });
 const cancelCapture = () => {
   trials.cancel();
   capture.disabled = false;
   updateCollection();
 };
 const exitCollection=()=>{cancelCapture();rows=[];collection.hidden=true;setCollectMode(false);updateCollection();};
 document.querySelector<HTMLButtonElement>('#collect-open')!.onclick=()=>{collection.hidden=false;setCollectMode(true);};document.querySelector<HTMLButtonElement>('#collect-close')!.onclick=exitCollection;sessionSelect.onchange=updateCollection;labelSelect.onchange=updateCollection;
 capture.onclick=()=>{const sessionNumber=Number(sessionSelect.value),label=labelSelect.value as Label,trial=rows.filter(r=>r.session===sessionNumber).length+1;if(trial>75||rows.filter(r=>r.session===sessionNumber&&r.label===label).length>=15){collectStatus.textContent=t('That session already has 15 trials for this pose.','Bu oturum için bu poz zaten 15 deneme var.');return;}if (!session || !video.srcObject) {
   collectStatus.textContent = t('Start the camera before capturing a trial.','Deneme yakalamadan önce kamerayı başlatın.');
   return;
 }
 trials.begin({session:sessionNumber,trial,label},generation);
 };
 document.querySelector<HTMLButtonElement>('#collect-download')!.onclick=()=>{if(!rows.length)return;const blob=new Blob([csv(rows)],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='signsense-trials.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),0);};document.querySelector<HTMLButtonElement>('#collect-clear')!.onclick=()=>{cancelCapture();rows=[];updateCollection();};window.addEventListener('pagehide',()=>{cancelCapture();rows=[];});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',stop);
 const localizeCamera=()=>{
  const cs=document.querySelector<HTMLElement>('#camera-state')!;
  const ls=document.querySelector<HTMLElement>('#live-state')!;
  if(cs.textContent==='Camera off · video stays on this device')cs.textContent=t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor');
  if(ls.textContent==='Loading local classifier…')ls.textContent=t('Loading local classifier…','Yerel sınıflandırıcı yükleniyor…');
  if(ls.textContent==='Local model ready · live gestures paused')ls.textContent=t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı');
  if(ls.textContent==='Local model ready · live gestures enabled')ls.textContent=t('Local model ready · live gestures enabled','Yerel model hazır · hareketler etkin');
  if(ls.textContent.includes('Local model unavailable'))ls.textContent=t('Not yet active — no trained model. Collect trials first.','Henüz aktif değil — eğitlenmiş model yok. Önce deneme toplayın.');
  const sb=document.querySelector<HTMLButtonElement>('#camera-start')!;
  if(sb.textContent==='Start camera')sb.textContent=t('Start camera','Kamerayı başlat');
  const stb=document.querySelector<HTMLButtonElement>('#camera-stop')!;
  if(stb.textContent==='Stop camera')stb.textContent=t('Stop camera','Kamerayı durdur');
  const gp=document.querySelector<HTMLButtonElement>('#gesture-pause')!;
  if(gp.textContent==='Resume gestures')gp.textContent=t('Resume gestures','Hareketleri sürdür');
  if(gp.textContent==='Pause gestures')gp.textContent=t('Pause gestures','Hareketleri duraklat');
  const co=document.querySelector<HTMLButtonElement>('#collect-open')!;
  if(co.textContent==='Collect local trials')co.textContent=t('Collect local trials','Yerel denemeleri topla');
  const cc=document.querySelector<HTMLButtonElement>('#collect-close')!;
  if(cc.textContent==='Close')cc.textContent=t('Close','Kapat');
  const el=document.querySelector<HTMLElement>('.collection-panel .eyebrow')!;
  if(el.textContent==='LOCAL DATASET')el.textContent=t('LOCAL DATASET','YEREL VERİ SETİ');
  const ch=document.querySelector<HTMLElement>('.collection-head strong')!;
  if(ch.textContent==='Collect hand-shape trials')ch.textContent=t('Collect hand-shape trials','El şekli örnekleri topla');
  onUiLangChange(localizeCamera);
 };
 localizeCamera();
}
import {mountDesk} from './desk';
import {mountStudio} from './studio';
import {mountOffline} from './offline';
import {isTauriRuntime,isVersionSkipped,markVersionSkipped,parseUpdateResult} from './updater';
import {mountA11yManager,getA11y,setA11y} from './a11y/index';
import {getUiLang,setUiLang,onUiLangChange,t,languageLabel} from './ui/strings';
import './prism.css';
import './modern.css';
import './display.css';
import './a11y/a11y.css';

const isTauri = isTauriRuntime();

let updateCheckInterval: number | undefined;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

async function checkForUpdate(): Promise<void> {
  if (!isTauri) return;
  try {
    const {invoke} = await import('@tauri-apps/api/core');
    const result: string = await invoke('check_for_update');
    const update = parseUpdateResult(result);
    if (!update || isVersionSkipped(update.version)) return;
    showUpdateDialog(update.version, update.body);
  } catch {}
}

async function downloadAndUpdate(): Promise<boolean> {
  if (!isTauri) return false;
  const dlg = document.getElementById('update-dialog') as HTMLDialogElement | null;
  const bodyEl = dlg?.querySelector<HTMLElement>('#update-body') ?? null;
  const downloadBtn = dlg?.querySelector<HTMLButtonElement>('#update-download') ?? null;
  if (downloadBtn) {
    downloadBtn.disabled = true;
    downloadBtn.textContent = t('Downloading…','İndiriliyor…');
  }
  if (bodyEl) {
    bodyEl.textContent = t(
      'Downloading and installing the update… The app may restart when it finishes.',
      'Güncelleme indiriliyor ve kuruluyor… Bitince uygulama yeniden başlayabilir.'
    );
  }
  try {
    const {invoke} = await import('@tauri-apps/api/core');
    await invoke('download_and_update');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (bodyEl) bodyEl.textContent = t('Download failed: {0}','İndirme başarısız: {0}').replace('{0}', message);
    if (downloadBtn) {
      downloadBtn.disabled = false;
      downloadBtn.textContent = t('Retry','Yeniden dene');
    }
    return false;
  }
}

function showUpdateDialog(version: string, body: string): void {
  let dlg = document.getElementById('update-dialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'update-dialog';
    dlg.innerHTML = `
      <h2 id="update-title">${t('Update available','Güncelleme mevcut')}</h2>
      <p id="update-body"></p>
      <div class="dialog-actions">
        <button id="update-download">${t('Download','İndir')}</button>
        <button id="update-skip">${t('Skip this version','Bu sürümü atla')}</button>
        <button id="update-later">${t('Later','Daha sonra')}</button>
      </div>
    `;
    const titleEl = dlg.querySelector('#update-title') as HTMLElement;
    titleEl.textContent = t('Update available','Güncelleme mevcut');
    const dlEl = dlg.querySelector('#update-download') as HTMLElement;
    dlEl.textContent = t('Download','İndir');
    const skEl = dlg.querySelector('#update-skip') as HTMLElement;
    skEl.textContent = t('Skip this version','Bu sürümü atla');
    const ltEl = dlg.querySelector('#update-later') as HTMLElement;
    ltEl.textContent = t('Later','Daha sonra');
    app.appendChild(dlg);
  }
  const bodyEl = dlg.querySelector('#update-body')!;
  bodyEl.textContent = `${t('New version','Yeni sürüm')} ${version}.\n${body}`;
  const downloadBtn = dlg.querySelector('#update-download') as HTMLButtonElement;
  downloadBtn.disabled = false;
  downloadBtn.onclick = async () => {
    const installed = await downloadAndUpdate();
    if (installed) dlg.close();
  };
  const skipBtn = dlg.querySelector('#update-skip') as HTMLButtonElement;
  skipBtn.onclick = () => {
    markVersionSkipped(version);
    dlg.close();
  };
  const laterBtn = dlg.querySelector('#update-later') as HTMLButtonElement;
  laterBtn.onclick = () => { dlg.close(); };
  dlg.showModal();
}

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
a11yOpen.type='button';a11yOpen.textContent=t('Accessibility','Erişilebilirlik');a11yOpen.className='access-open';
a11yOpen.setAttribute('aria-controls','a11y-panel');a11yOpen.setAttribute('aria-expanded','false');
const sidebar=app.querySelector<HTMLElement>('.sidebar');
if(sidebar)sidebar.append(a11yOpen);
const a11yPanel=document.createElement('section');
a11yPanel.id='a11y-panel';a11yPanel.className='a11y-panel';a11yPanel.hidden=true;
a11yPanel.setAttribute('aria-labelledby','a11y-title');
a11yPanel.innerHTML=`
<h2 id="a11y-title" tabindex="-1">${t('Accessibility','Erişilebilirlik')}</h2>
<label class="a11y-field"><span id="a11y-ui-lang-label">${t('Language','Dil')}</span> <select id="a11y-ui-lang"><option value="en">English</option><option value="tr">Türkçe</option></select></label>
<label class="a11y-check"><input id="a11y-voice-commands" type="checkbox"> <span id="a11y-voice-commands-label">${t('Voice commands','Sesli komutlar')}</span></label>
<label class="a11y-check"><input id="a11y-auto-read" type="checkbox"> <span id="a11y-auto-read-label">${t('Read PDF automatically when opened','PDF açılınca otomatik oku')}</span></label>
<label class="a11y-check"><input id="a11y-resume-pos" type="checkbox"> <span id="a11y-resume-pos-label">${t('Resume where I left off','Kaldığım yerden devam et')}</span></label>
<label class="a11y-field"><span id="a11y-voice-select-label">${t('Voice library','Ses kütüphanesi')}</span> <select id="a11y-voice-select" aria-describedby="a11y-voice-note"></select></label>
<p id="a11y-voice-note" class="a11y-hint">${t('Neural voices run on your device. Voices that need downloading are fetched once on first selection and cached in this browser.','Nöral sesler cihazınızda üretilir. İndirilecek sesler ilk seçimde bir kez indirilir ve bu tarayıcıda saklanır.')}</p>
<div class="a11y-row"><button type="button" id="a11y-read-pdf">${t('Read PDF page','PDF sayfasını oku')}</button><button type="button" id="a11y-read-all-pdf">${t('Read all','Tümünü oku')}</button></div>
<div class="a11y-row"><button type="button" id="a11y-pause">${t('Pause','Duraklat')}</button><button type="button" id="a11y-resume">${t('Resume','Devam')}</button><button type="button" id="a11y-stop">${t('Stop','Durdur')}</button></div>
<p id="a11y-status" class="a11y-status" role="status" aria-live="polite"></p>
`;
app.append(a11yPanel);
const a11yStatus=a11yPanel.querySelector<HTMLElement>('#a11y-status')!;
const a11yUiLang=a11yPanel.querySelector<HTMLSelectElement>('#a11y-ui-lang')!;
a11yUiLang.value=getUiLang();
const applyUiLabels=()=>{
  a11yOpen.textContent=t('Accessibility','Erişilebilirlik');
  a11yPanel.lang=getUiLang();
  a11yPanel.querySelector('#a11y-title')!.textContent=t('Accessibility','Erişilebilirlik');
  a11yPanel.querySelector('#a11y-ui-lang-label')!.textContent=t('Language','Dil');
  a11yPanel.querySelector('#a11y-voice-commands-label')!.textContent=t('Voice commands','Sesli komutlar');
  a11yPanel.querySelector('#a11y-auto-read-label')!.textContent=t('Read PDF automatically when opened','PDF açılınca otomatik oku');
  a11yPanel.querySelector('#a11y-resume-pos-label')!.textContent=t('Resume where I left off','Kaldığım yerden devam et');
  a11yPanel.querySelector('#a11y-voice-select-label')!.textContent=t('Voice library','Ses kütüphanesi');
  a11yPanel.querySelector('#a11y-voice-note')!.textContent=t('Neural voices run on your device. Voices that need downloading are fetched once on first selection and cached in this browser.','Nöral sesler cihazınızda üretilir. İndirilecek sesler ilk seçimde bir kez indirilir ve bu tarayıcıda saklanır.');
  a11yPanel.querySelector('#a11y-read-pdf')!.textContent=t('Read PDF page','PDF sayfasını oku');
  a11yPanel.querySelector('#a11y-read-all-pdf')!.textContent=t('Read all','Tümünü oku');
  a11yPanel.querySelector('#a11y-pause')!.textContent=t('Pause','Duraklat');
  a11yPanel.querySelector('#a11y-resume')!.textContent=t('Resume','Devam');
  a11yPanel.querySelector('#a11y-stop')!.textContent=t('Stop','Durdur');
  a11yUiLang.value=getUiLang();
  document.documentElement.lang=getUiLang();
  document.title=t('SignSense - Study','SignSense - Çalışma');
  if(!a11y.voice.supported)a11yStatus.textContent=t('Voice commands are not supported in this browser.','Sesli komutlar bu tarayıcıda desteklenmiyor.');
};
applyUiLabels();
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
  a11yStatus.textContent=t('Voice commands are not supported in this browser.','Sesli komutlar bu tarayıcıda desteklenmiyor.');
}
const stopVoiceCommands=(message?:string)=>{
  if(!a11y.voice.active()&&!voiceChk.checked)return;
  a11y.stopVoice();
  voiceChk.checked=false;
  if(message)a11yStatus.textContent=message;
};
voiceChk.onchange=()=>{
  if(voiceChk.checked){
    a11y.startVoice();
    if(a11y.voice.active())a11yStatus.textContent=t('Listening for voice commands.','Sesli komutlar dinleniyor.');
    else{voiceChk.checked=false;a11yStatus.textContent=t('Voice commands could not start.','Sesli komutlar başlatılamadı.');}
  }else{
    a11y.stopVoice();
    a11yStatus.textContent=t('Voice commands stopped.','Sesli komutlar durduruldu.');
  }
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoiceCommands(t('Voice commands stopped because the tab was hidden.','Sesli komutlar sekme gizlenince durduruldu.'))});
window.addEventListener('blur',()=>stopVoiceCommands(t('Voice commands stopped because focus was lost.','Sesli komutlar odak kaybedilince durduruldu.')));
new MutationObserver(()=>{if(app.dataset.mode==='GRAPH_MODE')stopVoiceCommands(t('Voice commands stopped when switching to graph mode.','Sesli komutlar grafik moduna geçince durduruldu.'))}).observe(app,{attributes:true,attributeFilter:['data-mode']});
const autoReadChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-auto-read')!;
autoReadChk.checked=a11y.autoRead.enabled();
autoReadChk.onchange=()=>{
  a11y.autoRead.set(autoReadChk.checked);
  a11yStatus.textContent=autoReadChk.checked
    ?t('The first page will be read automatically when a PDF opens.','PDF açıldığında ilk sayfa otomatik okunacak.')
    :t('Automatic reading turned off.','Otomatik okuma kapatıldı.');
};
const resumeChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-resume-pos')!;
resumeChk.checked=isResumeEnabled();
resumeChk.onchange=()=>{
  setResumeEnabled(resumeChk.checked);
  a11yStatus.textContent=resumeChk.checked
    ?t('Resume where I left off is on.','Kaldığım yerden devam et açık.')
    :t('Resume where I left off is off.','Kaldığım yerden devam et kapalı.');
};
const voiceSel=a11yPanel.querySelector<HTMLSelectElement>('#a11y-voice-select')!;
const refreshVoices=()=>{
  const previous=voiceSel.value;
  const voices=a11y.tts.getVoices();
  const groups:HTMLElement[]=[];
  const neural=voices.filter(v=>v.kind==='neural');
  const neuralGroups=new Map<string,HTMLOptGroupElement>();
  for(const v of neural){
    const language=languageLabel(v.lang);
    let group=neuralGroups.get(language);
    if(!group){
      group=document.createElement('optgroup');group.label=t(`${language} neural voices`,`${language} nöral sesler`);
      neuralGroups.set(language,group);groups.push(group);
    }
    const o=document.createElement('option');o.value=v.name;
    const stateText=v.ready?t('ready','hazır'):t(`~${v.sizeMB} MB download on first use`,`ilk kullanımda ~${v.sizeMB} MB indirilir`);
    o.textContent=t(`${v.label} — neural (${stateText})`,`${v.label} — nöral (${stateText})`);
    group.append(o);
  }
  const system=voices.filter(v=>v.kind==='system');
  if(system.length){
    const group=document.createElement('optgroup');group.label=t('Browser voices','Tarayıcı sesleri');
    for(const v of system){
      const o=document.createElement('option');o.value=v.name;o.textContent=`${v.label}${v.local?t(' (local)',' (yerel)'):''} [${v.lang}]`;group.append(o);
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
  if(event.type==='done'){progressKey='';progressStep=-1;a11yStatus.textContent=t('Reading finished.','Okuma tamamlandı.');return;}
  if(event.type==='cancel'){progressKey='';progressStep=-1;return;}
  if(event.type!=='progress')return;
  if(event.stage==='downloading'){
    announceProgress(`downloading:${event.voiceId}`,event.percent,value=>t(`${event.voiceName} downloading… %${value??0}`,`${event.voiceName} indiriliyor… %${value??0}`));
  }else if(event.stage==='loading'){
    announceProgress(`loading:${event.voiceId}`,event.percent,value=>value===undefined?t(`${event.voiceName} loading…`,`${event.voiceName} yükleniyor…`):t(`${event.voiceName} loading… %${value}`,`${event.voiceName} yükleniyor… %${value}`));
  }else if(event.stage==='synthesizing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=t(`${event.voiceName} is preparing speech…`,`${event.voiceName} seslendiriyor…`)+(event.chunks&&event.chunks>1?` (${event.chunk}/${event.chunks})`:'');
  }else if(event.stage==='playing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=t(`${event.voiceName} is reading…`,`${event.voiceName} okuyor…`);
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
  a11yStatus.textContent=t('Speech reading is not supported in this browser.','Bu tarayıcıda sesli okuma desteği yok.');
}
voiceSel.onchange=()=>{
  const selected=voiceSel.value;
  a11y.tts.selectVoice(selected);
  const voice=a11y.tts.getVoices().find(v=>v.name===selected);
  if(!voice)return;
  // When a Turkish voice is selected, switch UI to Turkish; English voice → English.
  if(voice.lang.startsWith('tr'))setUiLang('tr');else if(voice.lang.startsWith('en'))setUiLang('en');
  if(voice.kind==='neural'){
    if(voice.ready){a11yStatus.textContent=t(`${voice.label} selected (neural voice).`,`${voice.label} seçildi (nöral ses).`);}
    else{
      a11yStatus.textContent=t(`${voice.label} is downloading…`,`${voice.label} indiriliyor…`);
      void a11y.tts.prepareVoice(selected).then(ok=>{
        refreshVoices();
        if(ok&&voiceSel.value===selected)a11yStatus.textContent=t(`${voice.label} downloaded and ready.`,`${voice.label} indirildi ve hazır.`);
      });
    }
  }else{
    a11yStatus.textContent=t(`${voice.label} selected.`,`${voice.label} seçildi.`);
  }
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-pdf')!.onclick=()=>{
  a11y.pdf.readCurrent();
  a11yStatus.textContent=a11y.pdf.getPageCount()?t('Reading the current PDF page.','Geçerli PDF sayfası okunuyor.'):t('No PDF text to read.','Okunacak PDF metni yok.');
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-all-pdf')!.onclick=()=>{
  a11y.pdf.readAll();
  a11yStatus.textContent=a11y.pdf.getPageCount()?t(`${a11y.pdf.getPageCount()} pages are being read.`,`${a11y.pdf.getPageCount()} sayfa okunuyor.`):t('No PDF text to read.','Okunacak PDF metni yok.');
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-pause')!.onclick=()=>{a11y.tts.pause();a11yStatus.textContent=t('Reading paused.','Okuma duraklatıldı.');};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-resume')!.onclick=()=>{a11y.tts.resume();a11yStatus.textContent=t('Reading resumed.','Okuma sürdürülüyor.');};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-stop')!.onclick=()=>{a11y.tts.stop();a11y.pdf.stop();a11yStatus.textContent=t('Reading stopped.','Okuma durduruldu.');};
a11yUiLang.onchange=()=>{
  const nextLang=a11yUiLang.value==='tr'?'tr':'en';
  setUiLang(nextLang);
  applyUiLabels();
  refreshVoices();
  // When UI language changes, pick a matching voice (Turkish → Fahrettin, English → Bryce).
  const voices=a11y.tts.getVoices();
  const match=voices.find(v=>v.lang.startsWith(nextLang)&&v.kind==='neural');
  if(match){
    voiceSel.value=match.name;
    a11y.tts.selectVoice(match.name);
  }
  a11yStatus.textContent=nextLang==='tr'?t('Interface language set to Turkish.','Arayüz dili Türkçe olarak ayarlandı.'):t('Interface language set to English.','Arayüz dili İngilizce olarak ayarlandı.');
};
onUiLangChange(()=>{applyUiLabels();refreshVoices();document.documentElement.lang=getUiLang();});
window.addEventListener('signsense:a11y-change',()=>{
  autoReadChk.checked=a11y.autoRead.enabled();
  const selected=a11y.tts.selectedVoice();
  if(selected&&Array.from(voiceSel.options).some(option=>option.value===selected))voiceSel.value=selected;
});
mountDesk(app,dispatch);
mountStudio(app);
mountOffline(app);

if (isTauri) {
  checkForUpdate();
  updateCheckInterval = window.setInterval(checkForUpdate, CHECK_INTERVAL_MS);
}

export {dispatch,a11y};

