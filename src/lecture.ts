import {mountTranscriptSearch} from './transcriptSearch';
import {t,onUiLangChange,getUiLang} from './ui/strings';
import {mountSttButton,isSttSupported,stopTranscription,getTranscriptCues,clearTranscriptCues,transcribeVideo} from './stt';

export function mountLecture(video:HTMLVideoElement,host:HTMLElement){
 const controls=document.createElement('section');controls.className='lecture-tools';controls.setAttribute('aria-label','Lecture tools');controls.innerHTML='<button id="captions" data-action="captions" type="button">Captions</button><button id="transcript-toggle" aria-controls="transcript" aria-expanded="false" data-action="transcript-toggle" type="button">Transcript</button><button id="back-ten" data-action="back-ten" type="button">Back 10 seconds</button><label>Playback speed<select id="playback-speed"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></label><label>Caption file<input id="caption-file" type="file" accept=".vtt,text/vtt"></label><button id="stt-generate" type="button" hidden>'+t('Generate transcript','Transkript oluştur')+'</button><p id="transcript-status" role="status"></p><ol id="transcript" hidden></ol>';host.append(controls);const q=<T extends HTMLElement>(s:string)=>controls.querySelector<T>(s)!;const search=mountTranscriptSearch(q<HTMLOListElement>('#transcript'));let token=0,captionUrl:string|undefined,sourceUrl:string|undefined,disposed=false;const events=new AbortController();const root=host.closest<HTMLElement>('#app');const playButton=root?.querySelector<HTMLButtonElement>('.actions #flip');
 video.setAttribute('aria-label',t('Lesson video','Ders videosu'));
 const localize=()=>{
  q<HTMLButtonElement>('#captions').textContent=t('Captions','Altyazı');
  q<HTMLButtonElement>('#transcript-toggle').textContent=t('Transcript','Transkript');
  q<HTMLButtonElement>('#back-ten').textContent=t('Back 10 seconds','10 saniye geri');
  q<HTMLButtonElement>('#stt-generate').textContent=t('Generate transcript','Transkript oluştur');
  for(const label of controls.querySelectorAll('label')){
    const first=label.firstChild;
    if(first&&first.nodeType===Node.TEXT_NODE&&first.textContent){
      const txt=first.textContent.trim();
      if(txt==='Playback speed')first.textContent=t('Playback speed','Oynatma hızı')+' ';
      else if(txt==='Caption file')first.textContent=t('Caption file','Altyazı dosyası')+' ';
    }
  }
 };
 localize();onUiLangChange(localize);
  const sttBtn=q<HTMLButtonElement>('#stt-generate');
  sttBtn.onclick=async()=>{
    if(sttBtn.hidden)return;
    q<HTMLOListElement>('#transcript').replaceChildren();search.setCues([]);clearTranscriptCues();
    q('#transcript-status').textContent=t('Listening…','Dinleniyor…');
    await transcribeVideo(video,getUiLang()==='tr'?'tr-TR':'en-US',(cue)=>{
      const list=q<HTMLOListElement>('#transcript');
      list.hidden=false;
      const item=document.createElement('li'),button=document.createElement('button');
      button.type='button';button.dataset.action='transcript-cue';
      button.setAttribute('aria-label',Math.floor(cue.start/60)+':'+String(Math.floor(cue.start%60)).padStart(2,'0')+' '+cue.text);
      const time=document.createElement('span');
      time.textContent=Math.floor(cue.start/60)+':'+String(Math.floor(cue.start%60)).padStart(2,'0');
      button.append(time,document.createTextNode(' '+cue.text));
      button.onclick=()=>{if(video)video.currentTime=cue.start;list.querySelectorAll('[aria-current=true]').forEach(n=>n.removeAttribute('aria-current'));button.setAttribute('aria-current','true');};
      item.append(button);list.append(item);
      search.setCues(Array.from(list.querySelectorAll('button')).map(b=>b.textContent??''));
    },(msg)=>{q('#transcript-status').textContent=msg;});
    sttBtn.hidden=true;
  };
 const track=()=>video.textTracks[0];const clear=()=>{q<HTMLOListElement>('#transcript').replaceChildren();search.setCues([]);q('#transcript-status').textContent=t('No captions available','Altyazı yok');const stt=q<HTMLButtonElement>('#stt-generate');if(isSttSupported()){stt.hidden=false;}else{stt.hidden=true;}};
 const render=()=>{if(disposed)return;const ticket=++token,trk=track(),list=q<HTMLOListElement>('#transcript');search.setCues([]);list.replaceChildren();if(!trk){q('#transcript-status').textContent=t('No captions available','Altyazı yok');const stt=q<HTMLButtonElement>('#stt-generate');if(isSttSupported()){stt.hidden=false;}return;}trk.mode='hidden';q<HTMLButtonElement>('#stt-generate').hidden=true;const cues=Array.from(trk.cues??[]) as VTTCue[];if(!cues.length){q('#transcript-status').textContent=t('No captions available','Altyazı yok');const stt=q<HTMLButtonElement>('#stt-generate');if(isSttSupported()){stt.hidden=false;}return;}q('#transcript-status').textContent='';cues.forEach((cue,index)=>{const item=document.createElement('li'),button=document.createElement('button');button.type='button';button.id=`transcript-cue-${index+1}`;button.dataset.action='transcript-cue';button.setAttribute('aria-label',`${Math.floor(cue.startTime/60)}:${String(Math.floor(cue.startTime%60)).padStart(2,'0')} ${cue.text}`);const time=document.createElement('span');
 time.textContent=Math.floor(cue.startTime/60)+':'+String(Math.floor(cue.startTime%60)).padStart(2,'0');
 button.append(time,document.createTextNode(' '+cue.text));button.onclick=()=>{if(ticket!==token)return;video.currentTime=cue.startTime;list.querySelectorAll('[aria-current=true]').forEach(n=>n.removeAttribute('aria-current'));button.setAttribute('aria-current','true');};item.append(button);list.append(item);});search.setCues(cues.map(cue=>cue.text));};
 const listenTrack=(element?:HTMLTrackElement)=>{element?.addEventListener('load',render,{signal:events.signal});element?.addEventListener('error',clear,{signal:events.signal});setTimeout(render,0);};
 const setCaptions=(on:boolean)=>{const t=track();if(t)t.mode=on?'showing':'hidden';};q<HTMLButtonElement>('#captions').onclick=()=>setCaptions(track()?.mode!=='showing');q<HTMLButtonElement>('#transcript-toggle').onclick=()=>{const list=q<HTMLOListElement>('#transcript');list.hidden=!list.hidden;q('#transcript-toggle').setAttribute('aria-expanded',String(!list.hidden));search.setOpen(!list.hidden);if(root?.dataset.switchActive==='true')root.dataset.switchMenu=list.hidden?'lecture':'transcript';};q<HTMLButtonElement>('#back-ten').onclick=()=>{video.currentTime=Math.max(0,video.currentTime-10);};q<HTMLSelectElement>('#playback-speed').onchange=e=>video.playbackRate=Number((e.target as HTMLSelectElement).value);
 const sync=()=>{
  if(playButton){
   const verb=video.paused?t('Play','Oynat'):t('Pause','Duraklat');
   playButton.innerHTML=`${verb} <kbd aria-hidden="true">F</kbd>`;
  }
  if(!video.paused)root?.dispatchEvent(new CustomEvent('lecture-play'));
 };video.addEventListener('play',sync,{signal:events.signal});video.addEventListener('pause',sync,{signal:events.signal});video.addEventListener('loadedmetadata',render,{signal:events.signal});sync();listenTrack(video.querySelector('track')??undefined);
 // Native player controls and the accessible toolbar share the same text track.
 function updateCaptions(){
   const t=track();
   q('#captions').setAttribute('aria-pressed',String(t?.mode==='showing'));
   const current=t?.activeCues?.[0];
   const index=current?Array.from(t.cues??[]).indexOf(current):-1;
   const active=controls.querySelector('#transcript-cue-'+(index+1));
   const previous=controls.querySelector('#transcript [aria-current=true]');
   if(previous!==active){
     previous?.removeAttribute('aria-current');
     active?.setAttribute('aria-current','true');
   }
 }
 video.textTracks.addEventListener('change',updateCaptions,{signal:events.signal});
 video.addEventListener('timeupdate',updateCaptions,{signal:events.signal});
 updateCaptions();
 const picker=q<HTMLInputElement>('#caption-file');picker.onchange=async()=>{const current=++token,file=picker.files?.[0];picker.value='';if(!file)return;video.querySelectorAll('track').forEach(e=>e.remove());if(captionUrl)URL.revokeObjectURL(captionUrl);captionUrl=undefined;clear();const text=await file.text();if(current!==token||disposed||!text.trim().startsWith('WEBVTT'))return;captionUrl=URL.createObjectURL(file);const element=document.createElement('track');element.kind='captions';element.label=file.name;element.srclang='en';element.src=captionUrl;element.dataset.local='true';video.append(element);listenTrack(element);};
 return {leave(){video.pause();stopTranscription();},load(file:File,captions?:File){const current=++token;video.pause();video.querySelectorAll('track').forEach(e=>e.remove());if(captionUrl)URL.revokeObjectURL(captionUrl);if(sourceUrl)URL.revokeObjectURL(sourceUrl);captionUrl=undefined;clear();sourceUrl=URL.createObjectURL(file);video.poster='';video.src=sourceUrl;if(captions){void captions.text().then(text=>{if(current!==token||disposed)return;if(!text.trim().startsWith('WEBVTT'))return;captionUrl=URL.createObjectURL(captions);const element=document.createElement('track');element.kind='captions';element.src=captionUrl;element.dataset.local='true';video.append(element);listenTrack(element);});}},dispose(){disposed=true;token++;events.abort();video.pause();stopTranscription();if(captionUrl)URL.revokeObjectURL(captionUrl);if(sourceUrl)URL.revokeObjectURL(sourceUrl);controls.remove();}};
}

