import {createMarks} from './marks';
import {mountAccess,shortcut,shortcutEligible} from './access';
import {mountReader} from './reader';
import {available} from './actions';
import {mountCards,fromPassage} from './cards';
import {mountLecture} from './lecture';
import {mountSwitch} from './switch';
import {getA11y} from './a11y/index';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask, TextItem } from 'pdfjs-dist/types/src/display/api';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export type Command = 'next'|'back'|'flip'|'mark';
const cards=[['What is the capital of Türkiye?','Ankara'],['Which city spans two continents?','Istanbul'],['Which sea lies north of Türkiye?','Black Sea']];
const resets=new WeakMap<HTMLElement,()=>Promise<boolean>>();
export function resetStudy(root:HTMLElement):Promise<boolean>{return resets.get(root)?.()??Promise.resolve(false);}
export function mountStudy(root:HTMLElement,options:{preview?:boolean,signal?:AbortSignal}={}):(command:Command)=>void {
 root.dataset.markable='true';
  root.innerHTML=`<main class="shell">
  <header class="topbar">
   <a class="brand" href="./"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M7 29c4-6 8-9 13-9s9 3 13 9"/><path d="M9 13c4 4 7 6 11 6s8-2 11-6"/><circle cx="20" cy="20" r="16"/></svg></span><span class="brand-name">SignSense<small>PRIVATE STUDY DESK</small></span></a>
   <div class="session-meta"><span class="session-dot"></span><span>ON THIS DEVICE</span><span class="session-divider"></span><span>NO ACCOUNT · NO CLOUD INFERENCE</span></div>
  </header>
  <section class="welcome"><div><p class="eyebrow">A QUIETER WAY TO STUDY</p><h1>Study desk</h1><p class="sub">A handout, three cards, one short lecture. Kept on this device.</p></div><div class="welcome-seal" aria-hidden="true"><svg viewBox="0 0 180 112"><path d="M8 92c24-30 42-39 62-28s29 26 46 13 31-23 56-34"/><path d="M8 102c24-30 42-39 62-28s29 26 46 13 31-23 56-34"/><path d="M8 112c24-30 42-39 62-28s29 26 46 13 31-23 56-34"/><circle cx="132" cy="34" r="12"/></svg><span>FIELD NOTE 01</span></div></section>
  <div class="workbench">
   <aside class="sidebar" aria-label="Study tools">
    <div class="sidebar-section"><p class="eyebrow">WORKSPACES</p><nav class="workspace-nav" aria-label="Study workspaces">
     <button class="tab active" data-tab="PDF" aria-current="page"><span class="nav-icon" aria-hidden="true">01</span><span>Handout</span><span class="nav-arrow" aria-hidden="true">↗</span></button>
     <button class="tab" data-tab="Cards"><span class="nav-icon" aria-hidden="true">02</span><span>Cards</span><span class="nav-arrow" aria-hidden="true">↗</span></button>
     <button class="tab" data-tab="Lecture"><span class="nav-icon" aria-hidden="true">03</span><span>Lecture</span><span class="nav-arrow" aria-hidden="true">↗</span></button>
    </nav></div>
    <div class="material-card"><p class="eyebrow">ON YOUR DESK</p><div class="material-stamp" aria-hidden="true"><svg viewBox="0 0 80 58"><path d="M8 44 22 27l9 9 13-20 27 28z"/><path d="M14 48h53"/><circle cx="60" cy="14" r="5"/></svg></div><strong>Field notes</strong><span>Türkiye · 2 pages</span><label class="upload upload-quiet">Choose a PDF<input type="file" accept=".pdf" id="pdf-file"></label></div>
    <details class="assist-details" id="assist-details"><summary><span class="assist-symbol" aria-hidden="true">✳</span><span>Hand controls<small>Optional · on device</small></span><span class="summary-plus" aria-hidden="true">＋</span></summary><div id="assist-controls"></div></details>
    <p class="sidebar-note"><span class="lock-mark" aria-hidden="true">◆</span> Your files and camera stay on this device.</p>
   </aside>
   <section class="workspace" aria-label="Current study workspace">
    <div class="workspace-top"><div class="workspace-title"><p class="eyebrow">FIELD NOTES / 01</p><strong id="mode">Türkiye, in layers</strong><span id="hint">Select a passage to focus it</span></div><div class="workspace-tools"><button id="demo-start" class="demo-button" type="button"><span aria-hidden="true">▶</span> Start demo <kbd aria-hidden="true">F2</kbd></button><button id="demo-stop" class="demo-button demo-stop" type="button" aria-label="Stop demo" hidden>Stop preview</button></div></div>
    <p id="demo-state" class="demo-state" role="status" hidden>Demo is simulated; it never uses the camera.</p>
    <section id="reader" aria-label="PDF reader"><article class="paper"><p class="eyebrow">FIELD NOTES · 01</p><h2>Türkiye: a geography of connection</h2><p class="lede">A two page introduction to the places and landscapes that shape Türkiye.</p><div class="text-lines"><p tabindex="0">Türkiye connects southeastern Europe and western Asia across a varied landscape.</p><p tabindex="0">Its capital, Ankara, sits in the central Anatolian plateau.</p><p tabindex="0">Istanbul links the Bosporus and the two continents with a long history of trade.</p></div></article></section>
    <section id="cards" hidden><div class="flashcard"><span id="card-count">CARD 1 OF 3</span><h2 id="card-text">What is the capital of Türkiye?</h2><p>Use Flip to reveal the answer.</p></div></section>
    <section id="lecture" hidden><div class="video-wrap"><video class="lesson" controls playsinline preload="auto" poster="./demo/cover.svg"><source src="./demo/lesson.mp4" type="video/mp4"><track kind="captions" src="./demo/lesson.vtt" srclang="en" label="English" default></video></div><p class="caption">A short original introduction to Türkiye’s geography.</p><label class="upload upload-quiet">Open a video<input type="file" accept="video/*" id="video-file"></label><p id="play-error" role="status"></p></section>
    <div class="actions" aria-label="Workspace actions"><button id="back" type="button"><span aria-hidden="true">←</span> Back <kbd aria-hidden="true">↑</kbd></button><button id="mark" type="button"><span aria-hidden="true">✳</span> Highlight passage <kbd aria-hidden="true">H</kbd></button><button id="flip" type="button" hidden>Flip <kbd aria-hidden="true">F</kbd></button><button id="next" type="button">Next <span aria-hidden="true">→</span> <kbd aria-hidden="true">↓</kbd></button></div>
   </section>
  </div>
 </main>`;
 let section='PDF',card=0,face=false,pdfUrl:string|undefined,videoUrl:string|undefined;
 const q=<T extends HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const setTab=(tab:string)=>{if(section==='Lecture'&&tab!=='Lecture')lecture.leave();section=tab;root.dataset.tab=tab;delete root.dataset.switchMenu;root.querySelectorAll('.tab').forEach(b=>{const active=(b as HTMLElement).dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});q('#reader').hidden=tab!=='PDF';q('#cards').hidden=tab!=='Cards';q('#lecture').hidden=tab!=='Lecture';q('#mode').textContent=tab==='PDF'?'Türkiye, in layers':tab==='Cards'?'Flashcards':'Lecture';q('#hint').textContent=tab==='PDF'?'Select a passage to focus it':tab==='Cards'?'Flip a card to check your answer.':!video.poster?'Local video':'A short captioned lesson';q<HTMLButtonElement>('.actions #back').hidden=tab==='Lecture';q<HTMLButtonElement>('.actions #next').hidden=tab==='Lecture';q<HTMLButtonElement>('#mark').hidden=tab!=='PDF';q<HTMLButtonElement>('.actions #flip').hidden=tab==='PDF';
   // The footer is shared. An empty card deck must not disable lecture playback or PDF navigation.
   for(const button of root.querySelectorAll<HTMLButtonElement>('.actions #flip,.actions #next,.actions #back')){
     button.disabled=tab==='Cards'&&deck.isEmpty();
   }
   q<HTMLButtonElement>('.actions #flip').innerHTML=tab==='Lecture'?'Play / pause <kbd>F</kbd>':'Flip <kbd>F</kbd>';};
 root.querySelectorAll<HTMLElement>('.tab').forEach(b=>{const tab=b.dataset.tab!;b.id=`workspace-${tab.toLowerCase()}`;b.dataset.action=`workspace-${tab.toLowerCase()}`;b.addEventListener('click',()=>setTab(tab));});

 const host = q('#reader');
 const reader = mountReader(host,file=>replaceSource(file));
 const deck=mountCards(q('#cards'),reader);
 const marks=createMarks();
 let request=0;
 let generation=0;
 let task: PDFDocumentLoadingTask | undefined;
 let observer: IntersectionObserver | undefined;
 let renders = new Map<HTMLCanvasElement, RenderTask>();
 const setMarkable = (enabled: boolean) => {
   root.dataset.markable = String(enabled);
   q<HTMLButtonElement>('#mark').disabled = !enabled || root.dataset.collecting === 'true';
 };
 const releasePdf = () => {
   request++;
   generation++;
   observer?.disconnect();
   observer = undefined;
   for (const render of renders.values()) render.cancel();
   renders.clear();
   // The loading task owns the document transport and PDF worker.
   const previous = task;
   task = undefined;
   if (previous) void previous.destroy().catch(() => {});
   setMarkable(false);
   host.replaceChildren();
 };
 options.signal?.addEventListener('abort',releasePdf,{once:true});
 const drawDoc = async (doc: PDFDocumentProxy, owner: PDFDocumentLoadingTask, target:HTMLElement, ticket:number) => {
   let observer:IntersectionObserver|undefined;
   const renders=new Map<HTMLCanvasElement,RenderTask>();
   const valid=()=>request===ticket||task===owner;
   // Keep the two-page demo synchronous with replay readiness. For longer
   // documents, retain canvas pixels only near the scrolling viewport.
   const pages = new Map<HTMLCanvasElement, () => Promise<void>>();
   const fail = () => {
     if (task !== owner) return;
     q('#replacement-status').textContent = 'Could not render this page';
   };
   if (doc.numPages > 2) {
     observer = new IntersectionObserver(entries => {
       if (!valid()) return;
       for (const entry of entries) {
         const canvas = entry.target as HTMLCanvasElement;
         if (entry.isIntersecting) {
           void pages.get(canvas)?.().catch(fail);
         } else {
           renders.get(canvas)?.cancel();
           renders.delete(canvas);
           canvas.width = canvas.height = 0;
           delete canvas.dataset.rendered;
         }
       }
     }, {root: host, rootMargin:'800px 0px'});
   }
   try {
   let pageTexts:{page:number;text:string[]}[]=[];
   for (let n = 1; n <= doc.numPages; n++) {
     const page = await doc.getPage(n);
     if (!valid()) return false;
     const viewport = page.getViewport({scale:1.15});
     const canvas = document.createElement('canvas');
     canvas.className = 'pdf-page';
     canvas.dataset.page = String(n);
     canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;
     canvas.width = canvas.height = 0;
     const paint = async () => {
       if (!valid() || canvas.dataset.rendered || renders.has(canvas)) return;
       // Supersample vector text without changing layout or retaining oversized bitmaps.
       const scale = Math.min(2.5, 1600 / viewport.width, 4096 / viewport.height,
         Math.sqrt(4_000_000 / (viewport.width * viewport.height)));
       const sharp = page.getViewport({scale:1.15 * scale});
       canvas.width = Math.ceil(sharp.width);
       canvas.height = Math.ceil(sharp.height);
       const render = page.render({canvasContext:canvas.getContext('2d')!, viewport:sharp});
       renders.set(canvas, render);
       try {
         await render.promise;
         if (renders.get(canvas) === render) canvas.dataset.rendered = 'true';
       } catch (error) {
         if (renders.get(canvas) === render) throw error;
       } finally {
         if (renders.get(canvas) === render) renders.delete(canvas);
         page.cleanup();
       }
     };
     const content = await page.getTextContent();
     if (!valid()) return false;
     if (!observer || n === 1) await paint();
     if (!valid()) return false;
     target.append(canvas);
     if (observer) {
       pages.set(canvas, paint);
       observer.observe(canvas);
     }
     const grouped = new Map<number,string[]>();
     for (const item of content.items.filter((x): x is TextItem => 'str' in x && !!x.str.trim())) {
       const y = Math.round(item.transform[5]);
       const row = grouped.get(y) ?? [];
       row.push(item.str);
       grouped.set(y, row);
     }
     pageTexts.push({page:n,text:[...grouped.values()].flat()});
     if (!grouped.size) {
       const label = document.createElement('p');
       label.textContent = 'Image-only page';
       label.className = 'scan-label';
       target.append(label);
       const limitation=document.createElement('p');
       limitation.className='scan-limitations';
       limitation.textContent='Text extraction is unavailable. This page cannot be reflowed or highlighted.';
       target.append(limitation);
       canvas.dataset.passage = `${generation}:${n}:1`;
       canvas.dataset.scan = 'true';
       canvas.tabIndex = -1;
       canvas.setAttribute('aria-label', 'Image-only page ' + n);
       canvas.onfocus = canvas.onclick = () => reader.go(canvas.dataset.passage!);
     } else {
       canvas.setAttribute('aria-hidden','true');
       let ordinal=0;
       const layer = document.createElement('div');
       layer.className = 'text-lines';
       for (const [,parts] of [...grouped.entries()].sort((a,b) => b[0]-a[0])) {
         const p = document.createElement('p');
         p.textContent = parts.join(' ');
         p.tabIndex = -1;
         p.dataset.page = String(n);
         p.dataset.passage = `${generation}:${n}:${++ordinal}`;
         p.dataset.line = String(ordinal-1);
         p.onfocus = p.onclick = () => reader.go(p.dataset.passage!);
         layer.append(p);
       }
       target.append(layer);
     }
   }
   const a11y=getA11y();
   const transcript=a11y?.pdf;
   transcript?.setPages(pageTexts);
   // Otomatik okuma varsayılan olarak kapalıdır; yalnızca kullanıcı açtıysa ilk sayfa okunur.
   if(pageTexts.length&&transcript&&a11y?.autoRead.enabled()){transcript.readCurrent();}
   return {observer,renders};
   } catch(error) {observer?.disconnect();for(const render of renders.values())render.cancel();throw error;}
   finally {if(!valid())observer?.disconnect();}
 };
 const openPdf = async (url:string):Promise<boolean> => {
   const ticket=++request,owner=pdfjs.getDocument(url),target=document.createElement('div');
   try {
     const doc=await owner.promise;
     if(ticket!==request){await owner.destroy();return false;}
     const staged=await drawDoc(doc,owner,target,ticket);
     if(!staged||ticket!==request){if(staged)staged.observer?.disconnect();await owner.destroy();return false;}
     releasePdf();task=owner;observer=staged.observer;
     renders=staged.renders;
     host.replaceChildren(...target.childNodes);marks.clear();deck.clearMine();renderMarks();
     reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);host.scrollTo({top:0,behavior:'instant'});return true;
   }catch{await owner.destroy().catch(()=>{});if(ticket===request)q('#replacement-status').textContent='Could not open document';return false;}
 };
 const replaceSource=async(file:File|string):Promise<boolean>=>{
   q('#replacement-status').textContent='';
   if(typeof file==='string'){
     const paragraphs=file.trim().split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
     if(!paragraphs.length){q('#replacement-status').textContent='Enter some text';return false;}
     ++request;releasePdf();const layer=document.createElement('div');layer.className='text-lines';
     paragraphs.forEach((text,i)=>{const p=document.createElement('p');p.textContent=text;p.dataset.page='1';p.dataset.passage=generation+':1:'+(i+1);p.tabIndex=-1;p.onclick=p.onfocus=()=>reader.go(p.dataset.passage!);layer.append(p);});
     host.append(layer);marks.clear();deck.clearMine();renderMarks();reader.view('reading');reader.go(layer.firstElementChild!.getAttribute('data-passage')!);
     if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=undefined;return true;
   }
   const url=URL.createObjectURL(file),ok=await openPdf(url);
   if(ok){if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=url;deck.clearMine();}else URL.revokeObjectURL(url);return ok;
 };
 const dispatch = (command: Command) => {
   if (root.dataset.collecting === 'true') return;
   if (section === 'PDF') {
     const selected=host.querySelector<HTMLElement>('[aria-current=true]');
     const step = selected?{element:selected,scan:selected.dataset.scan==='true'}:undefined;
     if (!step) return;
     if (command === 'next' || command === 'back') {
       const delta = command === 'next' ? 1 : -1;
       reader.move(delta);
     }
     if (command === 'mark' && !step.scan) {
       marks.toggle(reader.current()!);renderMarks();
     }
     }else if(section==='Cards'){deck.move(command);}else if(section==='Lecture'&&command==='flip'){const v=q<HTMLVideoElement>('video.lesson');if(v.paused)v.play().catch(()=>q('#play-error').textContent='Playback was blocked. Press Play on the video to retry.');else v.pause();}};
 q('#back').onclick=()=>dispatch('back');q('#next').onclick=()=>dispatch('next');q('#flip').onclick=()=>dispatch('flip');q('#mark').onclick=()=>dispatch('mark');
 const access=options.preview?{shortcuts:()=>false}:mountAccess(root);
 if(!options.preview)mountSwitch(root);
 for(const id of ['back','next','flip','mark'])q(id.startsWith('#')?id:'#'+id).dataset.action=id;
 if(!options.preview)document.addEventListener('keydown',e=>{
  const enabled=access.shortcuts()&&root.dataset.collecting!=='true'&&!q('#demo-start').hidden;
  if(e.key==='m'&&shortcutEligible(e,enabled)){e.preventDefault();root.dispatchEvent(new CustomEvent('graph-toggle'));return;}
  if(root.dataset.mode==='GRAPH_MODE')return;
  const command=shortcut(e,enabled);
  if(!command)return;
  if(command==='demo'){const button=q<HTMLButtonElement>('#demo-start');if(!button.disabled&&button.getClientRects().length){e.preventDefault();button.click();}return;}
  const action=available(root).find(a=>a.id===command);if(action){e.preventDefault();action.run();}
 },options.signal?{signal:options.signal}:undefined);

 const tools=document.createElement('div');tools.className='passage-tools';
 tools.innerHTML='<button id="saved-passages" data-action="saved-passages">Saved passages</button><button id="paste-text" data-action="paste-text">Paste text</button><button id="undo-highlight" data-action="undo-highlight">Undo highlight change</button><p>Passages are saved for this session only. PDF extraction may omit text or change reading order; scanned pages cannot be highlighted.</p><p id="replacement-status" role="status"></p><section id="saved-panel" hidden><h2 id="saved-heading" tabindex="-1">Saved passages</h2><ul id="saved-list"></ul><button id="close-saved" data-action="close-saved">Close saved passages</button></section><dialog id="paste-dialog" aria-label="Paste text"><label>Passage text<textarea id="passage-text"></textarea></label><button id="use-text" data-action="use-text">Use text</button><button id="cancel-paste">Cancel</button></dialog><dialog id="replace-dialog" aria-label="Replace document"><p>Replace this document? Saved passages will be cleared after a successful replacement.</p><button id="confirm-replace">Replace document</button><button id="cancel-replace">Cancel</button></dialog>';
 tools.insertAdjacentHTML('beforeend','<dialog id="card-editor" aria-label="Make card"><label>Question<input id="card-question"></label><label>Answer<textarea id="card-answer"></textarea></label><p id="card-source"></p><p id="card-error" role="alert"></p><button id="save-card">Save card</button><button id="cancel-card">Cancel</button></dialog>');
 host.before(tools);
 const editor=q<HTMLDialogElement>('#card-editor');q<HTMLButtonElement>('#cancel-card').dataset.action='cancel-card';q<HTMLButtonElement>('#save-card').dataset.action='save-card';q('#cancel-card').onclick=()=>editor.close();q('#save-card').onclick=()=>{const question=q<HTMLInputElement>('#card-question').value.trim(),answer=q<HTMLTextAreaElement>('#card-answer').value.trim();if(!question||!answer){q('#card-error').textContent='Enter a question and answer.';return;}if(editor.dataset.source){deck.add({question,answer,sourceId:editor.dataset.source});delete editor.dataset.source;}editor.close();q('#saved-panel').hidden=true;delete root.dataset.switchSaved;setTab('Cards');};
 const focusPassage=()=>host.querySelector<HTMLElement>('[aria-current=true]')?.focus();
 const closeSaved=()=>{q('#saved-panel').hidden=true;delete root.dataset.switchSaved;focusPassage();};
 function renderMarks(){
   const saved=marks.list();
   for(const el of host.querySelectorAll<HTMLElement>('[data-passage]:not([data-scan=true])')){
     const text=el.textContent??'';if(saved.some(p=>p.id===el.dataset.passage)){if(!el.querySelector('mark')){const mark=document.createElement('mark');mark.textContent=text;el.replaceChildren(mark);}}else if(el.querySelector('mark'))el.textContent=text;
   }
   q('#mark').setAttribute('aria-pressed',String(saved.some(p=>p.id===reader.current()?.id)));
   const list=q('#saved-list');list.replaceChildren();
   for(const [index,passage] of saved.entries()){const item=document.createElement('li');const excerpt=document.createElement('p');excerpt.textContent='Saved item '+(index+1)+': Page '+passage.page+', '+passage.text;const select=document.createElement('button');select.textContent=`Saved item ${index+1}`;select.setAttribute('aria-label',`Saved item ${index+1}: page ${passage.page}, ${passage.text}`);select.id='saved-item-'+passage.id;select.dataset.action='saved-item';select.onclick=()=>{root.dataset.switchSaved=passage.id;back.hidden=false;make.hidden=false;};const back=document.createElement('button');back.textContent='Return to passage';back.id='return-'+passage.id;back.dataset.action='return-passage';back.hidden=root.dataset.switchActive==='true';back.onclick=()=>{setTab('PDF');reader.go(passage.id);closeSaved();};const make=document.createElement('button');make.textContent='Make card';make.id='make-card-'+passage.id;make.dataset.action='make-card';make.hidden=root.dataset.switchActive==='true';make.onclick=()=>{const editor=q<HTMLDialogElement>('#card-editor');q<HTMLInputElement>('#card-question').value=`What did you highlight on page ${passage.page}?`;q<HTMLTextAreaElement>('#card-answer').value=passage.text;q('#card-source').textContent=`Page ${passage.page}: ${passage.text}`;editor.dataset.source=passage.id;editor.showModal();};const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=()=>{const index=Array.from(list.children).indexOf(item);marks.toggle(passage);renderMarks();(list.children[index]?.querySelector('button')??q('#saved-heading')).focus();};item.append(excerpt,select,back,make,remove);list.append(item);}
 }
 host.addEventListener('passagechange',()=>q('#mark').setAttribute('aria-pressed',String(marks.list().some(p=>p.id===reader.current()?.id))));
 q('#saved-passages').onclick=()=>{renderMarks();q('#saved-panel').hidden=false;q('#saved-heading').focus();};q('#close-saved').onclick=closeSaved;
 q('#undo-highlight').onclick=()=>{marks.undo();renderMarks();};
 // pdf-transcript-open handler removed - button not in DOM
 const paste=q<HTMLDialogElement>('#paste-dialog'),confirmation=q<HTMLDialogElement>('#replace-dialog');
 let pending:File|string|undefined;
 function requestReplacement(file:File|string){if(marks.list().length||deck.hasMine()){pending=file;q('#replace-dialog p').textContent='Replace this document? Saved passages and your cards from this source will be cleared after a successful replacement.';confirmation.showModal();}else void reader.replace(file);}
 q('#paste-text').onclick=()=>paste.showModal();q('#cancel-paste').onclick=()=>paste.close();
 q('#use-text').onclick=()=>{const text=q<HTMLTextAreaElement>('#passage-text').value;if(!text.trim())return;paste.close();requestReplacement(text);};
 q('#confirm-replace').onclick=()=>{const file=pending;pending=undefined;confirmation.close();if(file!==undefined)void reader.replace(file);};
 q('#cancel-replace').onclick=()=>{pending=undefined;confirmation.close();};confirmation.oncancel=()=>{pending=undefined;};
 const video = q<HTMLVideoElement>('video.lesson');
 const track = q<HTMLTrackElement>('video.lesson track');
 const lecture=mountLecture(video,q('#lecture'));
 options.signal?.addEventListener('abort',()=>lecture.dispose(),{once:true});
 const caption = q('.caption');
 const originalCaption = caption.textContent;
 const originalPoster = video.poster;
 q<HTMLInputElement>('#video-file').onchange = e => {
   const f = (e.target as HTMLInputElement).files?.[0];
   if (!f) return;
   if (videoUrl) URL.revokeObjectURL(videoUrl);
   videoUrl = undefined;
   track.remove();
   video.removeAttribute('poster');
   lecture.load(f);
   caption.textContent = f.name;
   if (section === 'Lecture') q('#hint').textContent = 'Local video';
 };
 q<HTMLInputElement>('#pdf-file').onchange=e=>{const input=e.target as HTMLInputElement,f=input.files?.[0];input.value='';if(f)requestReplacement(f);};
 const dropZone=q('.workspace');
 const hasFiles=(e:DragEvent)=>Array.from(e.dataTransfer?.types??[]).includes('Files');
 dropZone.addEventListener('dragover',e=>{if(!hasFiles(e))return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';dropZone.dataset.dropping='true';});
 dropZone.addEventListener('dragleave',e=>{if(e.target===dropZone||!dropZone.contains(e.relatedTarget as Node|null))delete dropZone.dataset.dropping;});
 dropZone.addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();delete dropZone.dataset.dropping;const f=e.dataTransfer?.files?.[0];if(!f)return;if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))requestReplacement(f);else q('#replacement-status').textContent='Drop a PDF file to open it.';});
 window.addEventListener('pagehide',event=>{releasePdf();if(event.persisted){video.pause();return;}if(pdfUrl)URL.revokeObjectURL(pdfUrl);if(videoUrl)URL.revokeObjectURL(videoUrl);},options.signal?{signal:options.signal}:undefined);
 window.addEventListener('pageshow',event=>{if(event.persisted)void openPdf(pdfUrl??'./demo/notes.pdf');},options.signal?{signal:options.signal}:undefined);
 resets.set(root,async()=>{setTab('PDF');deck.reset();q('#reader').scrollTop=0;if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=undefined;q<HTMLInputElement>('#pdf-file').value='';const pdfReady=openPdf('./demo/notes.pdf');video.pause();video.poster=originalPoster;video.append(track);caption.textContent=originalCaption;if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=undefined;q<HTMLInputElement>('#video-file').value='';video.src='./demo/lesson.mp4';video.load();video.currentTime=0;return await pdfReady;});
 if(!options.preview)void openPdf('./demo/notes.pdf');
 return dispatch;
}
