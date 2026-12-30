import {start} from './camera';
import {features,gate,type Point,type Label} from './gesture';
import {csv,trialCapture,type Trial} from './collect';
import {canRunLive,dispatchLive,predict,type Model} from './predict';
import {replay} from './replay';
import {openTour} from './tour';
import {t,onUiLangChange} from './ui/strings';
import type {Command} from './study';
import type {Mode} from './graph/mode';

export function mountCameraPanel(dispatch:(command:Command)=>void,mode:{get:()=>Mode;read:(action:()=>void)=>void}):void{
 const controls=document.querySelector<HTMLElement>('#assist-controls');
 if(!controls) return;
 const panel=document.createElement('section');panel.className='camera-panel';
 panel.innerHTML='<div class="camera-copy"><div class="camera-heading"><span class="camera-icon" aria-hidden="true">✳</span><div><strong>'+t('Optional hand control','İsteğe bağlı el kontrolü')+'</strong><span id="camera-state" role="status">'+t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor')+'</span></div></div><span id="live-state" role="status">'+t('Loading local classifier…','Yerel sınıflandırıcı yükleniyor…')+'</span><span id="pose-state"><span>Pose: —</span> <span>Confidence: —</span> <span>Dwell: 0%</span></span><span id="perf-state">Results/s: — · skipped: 0 · p50/p95: —</span></div><div class="camera-actions"><button id="camera-start" type="button">'+t('Start camera','Kamerayı başlat')+'</button><button id="camera-stop" type="button" hidden>'+t('Stop camera','Kamerayı durdur')+'</button><button id="gesture-pause" type="button" disabled>'+t('Resume gestures','Hareketleri sürdür')+'</button><label class="dwell-control">'+t('Dwell','Durma süresi')+' <input id="dwell" type="range" min="250" max="1000" step="50" value="400" disabled><output id="dwell-value">400 ms</output></label></div><div class="preview" hidden><video id="camera-video" muted playsinline></video><canvas id="camera-overlay"></canvas></div>';
 controls.append(panel);
 const collection=document.createElement('section');collection.className='collection-panel';collection.hidden=true;collection.innerHTML='<div class="collection-head"><div><p class="eyebrow">'+t('LOCAL DATASET','YEREL VERİ SETİ')+'</p><strong>'+t('Collect hand-shape trials','El şekli örnekleri topla')+'</strong></div><button type="button" id="collect-close">'+t('Close','Kapat')+'</button></div><p>'+t('Each sample is a normalized 63-value landmark vector. Nothing is saved until you download it.','Her örnek normalize edilmiş 63-değerli bir vektördür. İndirene kadar hiçbir şey kaydedilmez.')+'</p><div class="collection-controls"><label>'+t('Session','Oturum')+' <select id="collect-session"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></label><label>'+t('Pose','Poz')+' <select id="collect-label"><option>'+t('neutral','nötr')+'</option><option>'+t('point','işaret')+'</option><option>'+t('fist','kapalık')+'</option><option>'+t('palm','palm')+'</option><option>'+t('pinch','pense')+'</option></select></label><button id="collect-capture" type="button" aria-label="'+t('Capture trial','Örnek yakala')+'">'+t('Capture one trial','Bir örnek yakala')+'</button><button id="collect-download" type="button" disabled>'+t('Download CSV','CSV indir')+'</button><button id="collect-clear" type="button">'+t('Clear','Temizle')+'</button></div><p id="collect-status" role="status">0 of 75 trials</p>';controls.append(collection);
 const collectToggle=document.createElement('button');collectToggle.id='collect-open';collectToggle.type='button';collectToggle.setAttribute('aria-label','Collect trials');collectToggle.textContent='Collect local trials';panel.append(collectToggle);
 let session:ReturnType<typeof start>|undefined;
 const state=document.querySelector<HTMLElement>('#camera-state'),startButton=document.querySelector<HTMLButtonElement>('#camera-start'),stopButton=document.querySelector<HTMLButtonElement>('#camera-stop'),preview=document.querySelector<HTMLElement>('.preview'),video=document.querySelector<HTMLVideoElement>('#camera-video'),canvas=document.querySelector<HTMLCanvasElement>('#camera-overlay');
 if(!state||!startButton||!stopButton||!preview||!video||!canvas) return;
 function showPose(pose:string,confidence:string,dwell:string){
  const poseStateEl=document.querySelector<HTMLElement>('#pose-state');
  if(!poseStateEl) return;
  const chips=poseStateEl.children;
  chips[0].textContent='Pose: '+pose;
  chips[1].textContent='Confidence: '+confidence;
  chips[2].textContent='Dwell: '+dwell;
 }
 const liveState=document.querySelector<HTMLElement>('#live-state'),poseState=document.querySelector<HTMLElement>('#pose-state'),perfState=document.querySelector<HTMLElement>('#perf-state'),pauseButton=document.querySelector<HTMLButtonElement>('#gesture-pause'),dwellInput=document.querySelector<HTMLInputElement>('#dwell'),dwellValue=document.querySelector<HTMLOutputElement>('#dwell-value');
 if(!liveState||!pauseButton||!dwellInput||!dwellValue) return;
 let classifier:Model|null=null,modelStatus:'loading'|'ready'|'missing'='loading',paused=true,progress=0,perfStart=performance.now(),resultTimes:number[]=[],skippedTimes:number[]=[],latencies:{at:number;value:number}[]=[],metricsTimer:number|undefined;
 const gestureGate=()=>gate(Number(dwellInput.value),fraction=>{progress=fraction;});let gateNow=gestureGate();
 const resetGate=()=>{gateNow=gestureGate();progress=0;showPose('—','—','0%');};
 let demoGate=gate(400),demoCancel:(()=>void)|undefined,demoTimer:number|undefined,demoActive=false,demoRunId=0,tour:ReturnType<typeof openTour>|undefined;
 const demoState=document.querySelector<HTMLElement>('#demo-state');
 const demoStart=document.querySelector<HTMLButtonElement>('#demo-start');
 const demoStop=document.querySelector<HTMLButtonElement>('#demo-stop');
 const tourStatus=document.createElement('p'),tourStop=document.createElement('button');
 tourStatus.id='tour-status';tourStatus.setAttribute('role','status');
 tourStop.id='tour-stop';tourStop.textContent='Stop preview';tourStop.hidden=true;
 document.querySelector('#app')?.append(tourStatus,tourStop);
 const updateMetrics=()=>{if(!session||!Number.isFinite(perfStart))return;const now=performance.now(),cutoff=now-60000;resultTimes=resultTimes.filter(t=>t>=cutoff);skippedTimes=skippedTimes.filter(t=>t>=cutoff);latencies=latencies.filter(v=>v.at>=cutoff);if(now<perfStart)return;const ordered=latencies.map(v=>v.value).sort((a,b)=>a-b),p=(q:number)=>ordered[Math.min(ordered.length-1,Math.floor((ordered.length-1)*q))]??0,duration=Math.max(1,Math.min(60,(now-perfStart)/1000));if(perfState) perfState.textContent=`Results/s: ${(resultTimes.length/duration).toFixed(1)} · skipped: ${skippedTimes.length} · p50/p95: ${ordered.length ? p(.5).toFixed(0) + "/" + p(.95).toFixed(0) + " ms" : "—"}`;};
 pauseButton.onclick=()=>{paused=!paused;liveState.textContent=paused?t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı'):t('Local model ready · live gestures enabled','Yerel model hazır · hareketler etkin');pauseButton.textContent=paused?t('Resume gestures','Hareketleri sürdür'):t('Pause gestures','Hareketleri duraklat');resetGate();};
 dwellInput.oninput=()=>{dwellValue.value=`${dwellInput.value} ms`;resetGate();};
 const setModelMissing=()=>{modelStatus='missing';liveState.textContent=t('Not yet active — no trained model. Collect trials first.','Henüz aktif değil — eğitilmiş model yok. Önce deneme toplayın.');pauseButton.disabled=true;dwellInput.disabled=true;};
 const loadClassifier=async()=>{
  const modelUrl=new URL('model.json',document.baseURI);
  try{
   if(typeof navigator!=='undefined'&&navigator.onLine===false){
    const cached=typeof caches==='undefined'?undefined:await caches.match(modelUrl).catch(()=>undefined);
    if(!cached){setModelMissing();return;}
   }
   const response=await fetch(modelUrl);
   if(!response.ok)throw new Error('No trained model is available');
   const model=await response.json() as Model;
   predict(model,Array(63).fill(0));classifier=model;modelStatus='ready';liveState.textContent=t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı');pauseButton.disabled=false;dwellInput.disabled=false;
  }catch{setModelMissing();}
 };
 void loadClassifier();
 document.querySelectorAll<HTMLElement>('nav .tab').forEach(tab=>tab.addEventListener('click',resetGate));
 const finishDemo=(complete:boolean)=>{demoRunId++;demoCancel?.();demoCancel=undefined;if(demoTimer!==undefined)window.clearTimeout(demoTimer);demoTimer=undefined;demoGate=gate(400);demoActive=false;startButton.disabled=false;collectToggle.disabled=false;document.querySelector<HTMLVideoElement>('video.lesson')?.pause();resetGate();tour?.close();tour=undefined;if(demoStart) demoStart.hidden=false;if(demoStop) demoStop.hidden=true;tourStop.hidden=true;tourStatus.textContent=complete?'Demo complete':'Demo is simulated; it never uses the camera.';};
 if(demoStart) demoStart.onclick=()=>{if(!collection.hidden){if (demoState) demoState.hidden=false;if(demoState) demoState.textContent='Close collection before starting the demo.';return;}finishDemo(false);stop();const run=demoRunId;const lecture=document.querySelector<HTMLVideoElement>('video.lesson');void lecture?.play().then(()=>{lecture.pause();lecture.currentTime=0;}).catch(()=>{});tour=openTour(document.querySelector<HTMLElement>('#app')!);demoGate=gate(400);demoActive=true;startButton.disabled=true;collectToggle.disabled=true;tourStatus.textContent='Preparing demo · simulation only · camera off';tourStop.hidden=false;void tour.ready.then(restored=>{if(!demoActive||run!==demoRunId)return;if(!restored){finishDemo(false);tourStatus.textContent='Demo could not restore the bundled handout. Try again.';return;}tourStatus.textContent='Demo running · simulated gestures · camera off';demoCancel=replay((pose,points,ms)=>{draw(points,points,ms);const command=demoGate({label:pose,score:1},ms);if(command)tour?.dispatch(command);},tab=>document.querySelector<HTMLElement>(`#tour-sample [data-tab="${tab}"]`)?.click());demoTimer=window.setTimeout(()=>finishDemo(true),30000);});};
 if(demoStop) demoStop.onclick=()=>finishDemo(false);
 tourStop.onclick=()=>finishDemo(false);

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
 const stop=()=>{cancelCapture();session?.stop();generation++;session=undefined;if(metricsTimer!==undefined)window.clearInterval(metricsTimer);metricsTimer=undefined;preview.hidden=true;startButton.hidden=false;startButton.disabled=demoActive;stopButton.hidden=true;state.textContent=t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor');if(perfState) perfState.textContent='Results/s: — · skipped: 0 · p50/p95: —';resetGate();};
 document.querySelector('#app')?.addEventListener('switch-start',stop);
 startButton.onclick=()=>{if(demoActive||session)return;cancelCapture();const run=++generation;startButton.hidden=true;stopButton.hidden=false;state.textContent=t('Waiting for camera permission…','Kamera izni bekleniyor…');preview.hidden=false;canvas.dataset.frames='0';resultTimes=[];skippedTimes=[];latencies=[];perfStart=Infinity;let current:ReturnType<typeof start>;current=start(video,(image,world,ms)=>draw(image,world,ms,run),undefined,()=>{if(session===current){stop();state.textContent=t('Camera processing stopped. You can retry or use buttons and keys.','Kamera işlemi durduruldu. Tekrar deneyebilir veya düğmeleri ve tuşları kullanabilirsiniz.');}},()=>{if(performance.now()>=perfStart)skippedTimes.push(performance.now());});session=current;void current.ready.then(()=>{if(session===current){perfStart=performance.now()+5000;metricsTimer=window.setInterval(updateMetrics,1000);state.textContent=t('Camera on · one hand','Kamera açık · bir el');}}).catch(error=>{if(session===current){stop();state.textContent=t('Camera unavailable: {0}. You can still use buttons and keys.','Kamera kullanılamıyor: {0}. Düğmeleri ve tuşları kullanmaya devam edebilirsiniz.').replace('{0}',error instanceof Error?error.message:'izin reddedildi');}});};
 stopButton.onclick=stop;
 const sessionSelect=document.querySelector<HTMLSelectElement>('#collect-session'),labelSelect=document.querySelector<HTMLSelectElement>('#collect-label'),capture=document.querySelector<HTMLButtonElement>('#collect-capture'),download=document.querySelector<HTMLButtonElement>('#collect-download'),collectStatus=document.querySelector<HTMLElement>('#collect-status');
 if(!sessionSelect||!labelSelect||!capture||!download||!collectStatus) return;
 const updateCollection=()=>{const sessionNumber=Number(sessionSelect.value),n=rows.filter(r=>r.session===sessionNumber).length;collectStatus.textContent=t('Session {session}: {n}/75 trials · {label}: {m}/15','Oturum {session}: {n}/75 deneme · {label}: {m}/15').replace('{session}',String(sessionNumber)).replace('{n}',String(n)).replace('{label}',labelSelect.value).replace('{m}',String(rows.filter(r=>r.session===sessionNumber&&r.label===labelSelect.value).length));download.disabled=!rows.length;};
 const setCollectMode=(active:boolean)=>{const app=document.querySelector<HTMLElement>('#app');if(!app) return;app.dataset.collecting=String(active);resetGate();for(const selector of ['#back','#next','#flip','#mark']){const btn=document.querySelector<HTMLButtonElement>(selector);if(btn) btn.disabled=active||(selector==='#mark'&&app.dataset.markable==='false');}};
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
 const collectOpen=document.querySelector<HTMLButtonElement>('#collect-open');
 const collectClose=document.querySelector<HTMLButtonElement>('#collect-close');
 if(collectOpen) collectOpen.onclick=()=>{collection.hidden=false;setCollectMode(true);};
 if(collectClose) collectClose.onclick=exitCollection;
 sessionSelect.onchange=updateCollection;labelSelect.onchange=updateCollection;
 capture.onclick=()=>{const sessionNumber=Number(sessionSelect.value),label=labelSelect.value as Label,trial=rows.filter(r=>r.session===sessionNumber).length+1;if(trial>75||rows.filter(r=>r.session===sessionNumber&&r.label===label).length>=15){collectStatus.textContent=t('That session already has 15 trials for this pose.','Bu oturum için bu poz zaten 15 deneme var.');return;}if (!session || !video.srcObject) {
    collectStatus.textContent = t('Start the camera before capturing a trial.','Deneme yakalamadan önce kamerayı başlatın.');
    return;
  }
  trials.begin({session:sessionNumber,trial,label},generation);
  };
 download.onclick=()=>{if(!rows.length)return;const blob=new Blob([csv(rows)],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='signsense-trials.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),0);};
 const collectClear=document.querySelector<HTMLButtonElement>('#collect-clear');
 if(collectClear) collectClear.onclick=()=>{cancelCapture();rows=[];updateCollection();};
 window.addEventListener('pagehide',()=>{cancelCapture();rows=[];});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',stop);
 const localizeCamera=()=>{
  const cs=document.querySelector<HTMLElement>('#camera-state');
  const ls=document.querySelector<HTMLElement>('#live-state');
  if(cs && cs.textContent==='Camera off · video stays on this device')cs.textContent=t('Camera off · video stays on this device','Kamera kapalı · video bu cihazda kalıyor');
  if(ls){
   if(modelStatus==='missing')ls.textContent=t('Not yet active — no trained model. Collect trials first.','Henüz aktif değil — eğitilmiş model yok. Önce deneme toplayın.');
   else if(modelStatus==='loading')ls.textContent=t('Loading local classifier…','Yerel sınıflandırıcı yükleniyor…');
   else if(paused)ls.textContent=t('Local model ready · live gestures paused','Yerel model hazır · hareketler duraklatıldı');
   else ls.textContent=t('Local model ready · live gestures enabled','Yerel model hazır · hareketler etkin');
  }
  const sb=document.querySelector<HTMLButtonElement>('#camera-start');
  if(sb && sb.textContent==='Start camera')sb.textContent=t('Start camera','Kamerayı başlat');
  const stb=document.querySelector<HTMLButtonElement>('#camera-stop');
  if(stb && stb.textContent==='Stop camera')stb.textContent=t('Stop camera','Kamerayı durdur');
  const gp=document.querySelector<HTMLButtonElement>('#gesture-pause');
  if(gp && gp.textContent==='Resume gestures')gp.textContent=t('Resume gestures','Hareketleri sürdür');
  if(gp && gp.textContent==='Pause gestures')gp.textContent=t('Pause gestures','Hareketleri duraklat');
  const co=document.querySelector<HTMLButtonElement>('#collect-open');
  if(co && co.textContent==='Collect local trials')co.textContent=t('Collect local trials','Yerel denemeleri topla');
  const cc=document.querySelector<HTMLButtonElement>('#collect-close');
  if(cc && cc.textContent==='Close')cc.textContent=t('Close','Kapat');
  const el=document.querySelector<HTMLElement>('.collection-panel .eyebrow');
  if(el && el.textContent==='LOCAL DATASET')el.textContent=t('LOCAL DATASET','YEREL VERİ SETİ');
  const ch=document.querySelector<HTMLElement>('.collection-head strong');
  if(ch && ch.textContent==='Collect hand-shape trials')ch.textContent=t('Collect hand-shape trials','El şekli örnekleri topla');
  onUiLangChange(localizeCamera);
 };
 localizeCamera();
}
