import {mountTranscriptSearch} from './transcriptSearch';
import {t,onUiLangChange,getUiLang} from './ui/strings';
import {
  describeSttProgress,
  formatCueTime,
  isSttSupported,
  stopTranscription,
  clearTranscriptCues,
  transcribeVideo,
  type SttCue,
  type SttProgress,
} from './stt';

export function mountLecture(video:HTMLVideoElement,host:HTMLElement){
 const controls=document.createElement('section');controls.className='lecture-tools';controls.setAttribute('aria-label','Lecture tools');
 controls.innerHTML='<button id="captions" data-action="captions" type="button">Captions</button>'
  +'<button id="transcript-toggle" aria-controls="transcript" aria-expanded="false" data-action="transcript-toggle" type="button">Transcript</button>'
  +'<button id="transcript-edit" data-action="transcript-edit" type="button" hidden>'+t('Edit transcript','Transkripti düzenle')+'</button>'
  +'<button id="back-ten" data-action="back-ten" type="button">Back 10 seconds</button>'
  +'<label>Playback speed<select id="playback-speed"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></label>'
  +'<label>Caption file<input id="caption-file" type="file" accept=".vtt,text/vtt"></label>'
  +'<button id="stt-generate" type="button" hidden>'+t('Generate transcript','Transkript oluştur')+'</button>'
  +'<p id="transcript-status" role="status"></p><ol id="transcript" hidden></ol>'
  +'<dialog id="transcript-editor" aria-labelledby="transcript-editor-title" aria-describedby="transcript-editor-hint"><h2 id="transcript-editor-title">Edit transcript</h2><p id="transcript-editor-hint">Correct the text for any cue. Start times do not change.</p><div id="transcript-editor-rows" class="transcript-editor-rows"></div><p id="transcript-editor-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" id="save-transcript-edit" data-action="save-transcript-edit">Save changes</button><button type="button" id="cancel-transcript-edit" data-action="cancel-transcript-edit">Cancel</button></div></dialog>';
 host.append(controls);
 const q=<T extends HTMLElement>(s:string)=>controls.querySelector<T>(s)!;
 const status=q('#transcript-status');
 const sttBtn=q<HTMLButtonElement>('#stt-generate');
 const editBtn=q<HTMLButtonElement>('#transcript-edit');
 const listEl=q<HTMLOListElement>('#transcript');
 const editor=q<HTMLDialogElement>('#transcript-editor');
 const editorRows=q<HTMLElement>('#transcript-editor-rows');
 const editorError=q<HTMLElement>('#transcript-editor-error');
 const editorTitle=q<HTMLElement>('#transcript-editor-title');
 const editorHint=q<HTMLElement>('#transcript-editor-hint');
 const saveEditBtn=q<HTMLButtonElement>('#save-transcript-edit');
 const cancelEditBtn=q<HTMLButtonElement>('#cancel-transcript-edit');
 const search=mountTranscriptSearch(listEl);
 let token=0,captionUrl:string|undefined,sourceUrl:string|undefined,disposed=false;
 let sttRunning=false,sttRun=0;
 type EditKind={kind:'stt'}|{kind:'vtt';cues:VTTCue[]};
 let editKind:EditKind|undefined;
 const sttCues:SttCue[]=[];
 const events=new AbortController();
 const root=host.closest<HTMLElement>('#app');
 const playButton=root?.querySelector<HTMLButtonElement>('.actions #flip');
 const cueLabel=(index:number,time:string)=>t(`Cue ${index+1} · ${time}`,`İpucu ${index+1} · ${time}`);
 const track=()=>video.textTracks[0];
 const hasTranscriptCues=()=>sttCues.length>0||Array.from(track()?.cues??[]).length>0;
 const syncEditVisibility=()=>{editBtn.hidden=!(hasTranscriptCues()&&!listEl.hidden);};
 const hideEditorError=()=>{editorError.hidden=true;editorError.textContent='';delete editorError.dataset.code;};
 function closeTranscriptEditor(clearRows=false){
  if(editor.open)editor.close();
  editKind=undefined;
  hideEditorError();
  if(clearRows)editorRows.replaceChildren();
 }

 video.setAttribute('aria-label',t('Lesson video','Ders videosu'));

 const localize=()=>{
  q<HTMLButtonElement>('#captions').textContent=t('Captions','Altyazı');
  q<HTMLButtonElement>('#transcript-toggle').textContent=t('Transcript','Transkript');
  editBtn.textContent=t('Edit transcript','Transkripti düzenle');
  q<HTMLButtonElement>('#back-ten').textContent=t('Back 10 seconds','10 saniye geri');
  sttBtn.textContent=sttRunning?t('Transcribing…','Yazıya dökülüyor…'):t('Generate transcript','Transkript oluştur');
  editorTitle.textContent=t('Edit transcript','Transkripti düzenle');
  editorHint.textContent=t('Correct the text for any cue. Start times do not change.','Herhangi bir ipucunun metnini düzeltin. Başlangıç zamanları değişmez.');
  saveEditBtn.textContent=t('Save changes','Değişiklikleri kaydet');
  cancelEditBtn.textContent=t('Cancel','İptal');
  for(const row of editorRows.querySelectorAll<HTMLElement>('.transcript-editor-row')){
    const label=row.querySelector<HTMLElement>('.transcript-editor-label');
    if(label)label.textContent=cueLabel(Number(row.dataset.cueIndex),row.dataset.cueTime??'0:00');
  }
  if(editorError.dataset.code==='empty')editorError.textContent=t('Enter text for every cue.','Her ipucu için metin girin.');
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

 const setTranscriptOpen=(open:boolean)=>{
  listEl.hidden=!open;
  q<HTMLButtonElement>('#transcript-toggle').setAttribute('aria-expanded',String(open));
  search.setOpen(open);
  syncEditVisibility();
  if(root?.dataset.switchActive==='true')root.dataset.switchMenu=open?'transcript':'lecture';
 };

 // Stops any in-flight transcription without clearing cues that are already on screen.
 const cancelStt=()=>{
  sttRun+=1;
  const wasRunning=sttRunning;
  if(wasRunning)stopTranscription();
  sttRunning=false;
  sttBtn.disabled=false;
  if(wasRunning)status.textContent=t('Transcription stopped.','Transkripsiyon durduruldu.');
  localize();
 };

 const renderSttCues=(cues:readonly SttCue[])=>{
  listEl.replaceChildren();
  cues.forEach((cue,index)=>{
   const item=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.id=`transcript-cue-${index+1}`;button.dataset.action='transcript-cue';
   const start=formatCueTime(cue.start);
   button.setAttribute('aria-label',`${start} ${cue.text}`);
   const time=document.createElement('span');time.textContent=start;
   button.append(time,document.createTextNode(' '+cue.text));
   button.onclick=()=>{
    if(disposed)return;
    video.currentTime=cue.start;
    listEl.querySelectorAll('[aria-current=true]').forEach(n=>n.removeAttribute('aria-current'));
    button.setAttribute('aria-current','true');
   };
   item.append(button);listEl.append(item);
  });
  search.setCues(cues.map(cue=>cue.text));
  syncEditVisibility();
 };

 sttBtn.onclick=async()=>{
  if(sttBtn.hidden||sttRunning||disposed)return;
  const run=++sttRun;
  sttRunning=true;
  sttCues.length=0;clearTranscriptCues();
  listEl.replaceChildren();search.setCues([]);
  editBtn.hidden=true;closeTranscriptEditor(true);
  setTranscriptOpen(true);
  sttBtn.disabled=true;localize();
  status.textContent=describeSttProgress({stage:'decode'});
  try{
   const result=await transcribeVideo(video,getUiLang(),(progress:SttProgress)=>{
    if(run!==sttRun||disposed)return;
    status.textContent=describeSttProgress(progress);
   });
   if(run!==sttRun||disposed)return;
   sttRunning=false;sttBtn.disabled=false;
   sttCues.push(...result);
   if(!result.length){
    localize();
    status.textContent=t('No speech was found in this video.','Bu videoda konuşma bulunamadı.');
    sttBtn.hidden=!isSttSupported();
    return;
   }
   renderSttCues(result);
   status.textContent=t('Transcript created on this device.','Transkript bu cihazda oluşturuldu.');
   localize();
   sttBtn.hidden=true;
  }catch(error){
   if(run!==sttRun||disposed)return;
   sttRunning=false;sttBtn.disabled=false;
   localize();
   sttBtn.hidden=!isSttSupported();
   status.textContent=error instanceof Error?error.message:String(error);
  }
 };

 const clear=()=>{
  cancelStt();
  editBtn.hidden=true;
  closeTranscriptEditor(true);
  sttCues.length=0;clearTranscriptCues();
  listEl.replaceChildren();search.setCues([]);
  status.textContent=t('No captions available','Altyazı yok');
  sttBtn.hidden=!isSttSupported();
 };

 const render=()=>{
  if(disposed)return;
  if(editor.open)closeTranscriptEditor(false);
  const ticket=++token,trk=track();
  search.setCues([]);listEl.replaceChildren();
  editBtn.hidden=true;
  if(!trk){
   status.textContent=t('No captions available','Altyazı yok');
   sttBtn.hidden=!isSttSupported();
   return;
  }
  sttCues.length=0;
  trk.mode='hidden';
  sttBtn.hidden=true;
  const cues=Array.from(trk.cues??[]) as VTTCue[];
  if(!cues.length){
   status.textContent=t('No captions available','Altyazı yok');
   sttBtn.hidden=!isSttSupported();
   return;
  }
  status.textContent='';
  cues.forEach((cue,index)=>{
   const item=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.id=`transcript-cue-${index+1}`;button.dataset.action='transcript-cue';
   button.setAttribute('aria-label',`${Math.floor(cue.startTime/60)}:${String(Math.floor(cue.startTime%60)).padStart(2,'0')} ${cue.text}`);
   const time=document.createElement('span');
   time.textContent=Math.floor(cue.startTime/60)+':'+String(Math.floor(cue.startTime%60)).padStart(2,'0');
   button.append(time,document.createTextNode(' '+cue.text));
   button.onclick=()=>{
    if(ticket!==token||disposed)return;
    video.currentTime=cue.startTime;
    listEl.querySelectorAll('[aria-current=true]').forEach(n=>n.removeAttribute('aria-current'));
    button.setAttribute('aria-current','true');
   };
   item.append(button);listEl.append(item);
  });
  search.setCues(cues.map(cue=>cue.text));
  syncEditVisibility();
 };

 const listenTrack=(element?:HTMLTrackElement)=>{
  element?.addEventListener('load',render,{signal:events.signal});
  element?.addEventListener('error',clear,{signal:events.signal});
  setTimeout(render,0);
 };
 const setCaptions=(on:boolean)=>{const t=track();if(t)t.mode=on?'showing':'hidden';};

 q<HTMLButtonElement>('#captions').onclick=()=>setCaptions(track()?.mode!=='showing');
 q<HTMLButtonElement>('#transcript-toggle').onclick=()=>setTranscriptOpen(listEl.hidden);
 q<HTMLButtonElement>('#back-ten').onclick=()=>{video.currentTime=Math.max(0,video.currentTime-10);};
 q<HTMLSelectElement>('#playback-speed').onchange=e=>video.playbackRate=Number((e.target as HTMLSelectElement).value);

 const sync=()=>{
  if(playButton){
   const verb=video.paused?t('Play','Oynat'):t('Pause','Duraklat');
   playButton.innerHTML=`${verb} <kbd aria-hidden="true">F</kbd>`;
  }
  if(!video.paused)root?.dispatchEvent(new CustomEvent('lecture-play'));
 };
 video.addEventListener('play',sync,{signal:events.signal});
 video.addEventListener('pause',sync,{signal:events.signal});
 video.addEventListener('loadedmetadata',render,{signal:events.signal});
 sync();
 listenTrack(video.querySelector('track')??undefined);

 // Native player controls and the accessible toolbar share the same text track.
 function updateCaptions(){
  const t=track();
  q('#captions').setAttribute('aria-pressed',String(t?.mode==='showing'));
  if(sttCues.length){
   const at=video.currentTime;
   const index=sttCues.findIndex(cue=>at>=cue.start&&at<cue.end);
   const active=index>=0?controls.querySelector('#transcript-cue-'+(index+1)):null;
   const previous=controls.querySelector('#transcript [aria-current=true]');
   if(previous!==active){
    previous?.removeAttribute('aria-current');
    active?.setAttribute('aria-current','true');
   }
   return;
  }
  const current=t?.activeCues?.[0];
  const index=current?Array.from(t?.cues??[]).indexOf(current):-1;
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

 const picker=q<HTMLInputElement>('#caption-file');
 picker.onchange=async()=>{
  const current=++token,file=picker.files?.[0];picker.value='';
  if(!file)return;
  video.querySelectorAll('track').forEach(e=>e.remove());
  if(captionUrl)URL.revokeObjectURL(captionUrl);
  captionUrl=undefined;clear();
  const text=await file.text();
  if(current!==token||disposed||!text.trim().startsWith('WEBVTT'))return;
  captionUrl=URL.createObjectURL(file);
  const element=document.createElement('track');
  element.kind='captions';element.label=file.name;element.srclang='en';element.src=captionUrl;element.dataset.local='true';
  video.append(element);listenTrack(element);
 };

 function openTranscriptEditor(){
  if(disposed||sttRunning||editor.open)return;
  const vttCues=sttCues.length?[]:Array.from(track()?.cues??[]) as VTTCue[];
  const items=sttCues.length?sttCues.map(cue=>({start:cue.start,text:cue.text})):vttCues.map(cue=>({start:cue.startTime,text:cue.text}));
  if(!items.length)return;
  editKind=sttCues.length?{kind:'stt'}:{kind:'vtt',cues:vttCues};
  editorRows.replaceChildren();
  hideEditorError();
  items.forEach((item,index)=>{
   const row=document.createElement('label');row.className='transcript-editor-row';row.dataset.cueIndex=String(index);row.dataset.cueTime=formatCueTime(item.start);
   const label=document.createElement('span');label.className='transcript-editor-label';label.textContent=cueLabel(index,row.dataset.cueTime!);
   const field=document.createElement('textarea');field.rows=2;field.maxLength=2000;field.value=item.text;field.id=`transcript-edit-cue-${index+1}`;field.autocomplete='off';
   field.addEventListener('input',()=>{if(field.getAttribute('aria-invalid')){field.removeAttribute('aria-invalid');hideEditorError();}});
   row.append(label,field);editorRows.append(row);
  });
  editor.showModal();
  editorRows.querySelector<HTMLTextAreaElement>('textarea')?.focus();
 }
 function saveTranscriptEditor(){
  if(!editKind)return;
  const fields=Array.from(editorRows.querySelectorAll<HTMLTextAreaElement>('textarea'));
  const texts=fields.map(field=>field.value.replace(/\s+/g,' ').trim());
  const invalid=fields.findIndex((_,index)=>!texts[index]);
  if(invalid>=0){
   editorError.hidden=false;editorError.textContent=t('Enter text for every cue.','Her ipucu için metin girin.');editorError.dataset.code='empty';
   fields[invalid].setAttribute('aria-invalid','true');fields[invalid].focus();return;
  }
  const query=controls.querySelector<HTMLInputElement>('#find-query')?.value??'';
  const kind=editKind.kind;
  if(kind==='stt'){
   if(!sttCues.length){editor.close();return;}
   texts.forEach((text,index)=>{if(sttCues[index])sttCues[index].text=text;});
   editKind=undefined;
   renderSttCues(sttCues);
   editor.close();
  }else{
   const cues=editKind.cues;
   texts.forEach((text,index)=>{if(cues[index])cues[index].text=text;});
   editKind=undefined;
   editor.close();
   render();
  }
  status.textContent=t('Transcript updated on this device.','Transkript bu cihazda güncellendi.');
  if(query){
   const field=controls.querySelector<HTMLInputElement>('#find-query');
   if(field){field.value=query;field.dispatchEvent(new Event('input',{bubbles:true}));}
  }
  updateCaptions();
  if(!editBtn.hidden&&editBtn.isConnected)editBtn.focus();
 }
 editBtn.onclick=()=>openTranscriptEditor();
 saveEditBtn.onclick=()=>saveTranscriptEditor();
 cancelEditBtn.onclick=()=>editor.close();
 editor.addEventListener('close',()=>{
  editKind=undefined;hideEditorError();
  if(!disposed&&!editBtn.hidden&&editBtn.isConnected)editBtn.focus();
 });

 return {
  leave(){cancelStt();closeTranscriptEditor(true);video.pause();},
  load(file:File,captions?:File){
   const current=++token;
   video.pause();
   video.querySelectorAll('track').forEach(e=>e.remove());
   if(captionUrl)URL.revokeObjectURL(captionUrl);
   if(sourceUrl)URL.revokeObjectURL(sourceUrl);
   captionUrl=undefined;clear();
   sourceUrl=URL.createObjectURL(file);video.poster='';video.src=sourceUrl;
   if(captions){
    void captions.text().then(text=>{
     if(current!==token||disposed)return;
     if(!text.trim().startsWith('WEBVTT'))return;
     captionUrl=URL.createObjectURL(captions);
     const element=document.createElement('track');
     element.kind='captions';element.src=captionUrl;element.dataset.local='true';
     video.append(element);listenTrack(element);
    });
   }
  },
  dispose(){
   disposed=true;token++;events.abort();
   cancelStt();stopTranscription();clearTranscriptCues();
   closeTranscriptEditor(true);
   video.pause();
   if(captionUrl)URL.revokeObjectURL(captionUrl);
   if(sourceUrl)URL.revokeObjectURL(sourceUrl);
   controls.remove();
  },
 };
}
