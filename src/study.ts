import {createMarks} from './marks';
import {mountAccess,shortcut,shortcutEligible} from './access';
import {mountReader} from './reader';
import {available} from './actions';
import {mountCards,fromPassage} from './cards';
import {mountLecture} from './lecture';
import {mountSwitch} from './switch';
import {getA11y} from './a11y/index';
import {createSnapshot,parseSnapshot,downloadSnapshot,snapshotFilename,currentGraphSnapshot,applyGraphSnapshot,SNAPSHOT_MAX_BYTES,type SnapshotTab} from './snapshot';
import {getUiLang,setUiLang,t,onUiLangChange} from './ui/strings';
import {toast} from './ui/toast';
import {mountOcrButton} from './ocr';
import {normalizeOcrLines,planLineEdits} from './ocrEdit';
import {foldSearchText,highlightTerms} from './search';
import {fileKeyFor,getPosition,isResumeEnabled,savePosition,setResumeEnabled,forgetPosition,type ReadingPosition} from './reading-position';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask, TextItem } from 'pdfjs-dist/types/src/display/api';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export type Command = 'next'|'back'|'flip'|'mark';
const cards=[['What is the capital of TÃ¼rkiye?','Ankara'],['Which city spans two continents?','Istanbul'],['Which sea lies north of TÃ¼rkiye?','Black Sea']];
const resets=new WeakMap<HTMLElement,()=>Promise<boolean>>();
export function resetStudy(root:HTMLElement):Promise<boolean>{return resets.get(root)?.()??Promise.resolve(false);}
export function mountStudy(root:HTMLElement,options:{preview?:boolean,signal?:AbortSignal}={}):(command:Command)=>void {
 root.dataset.markable='true';
  root.innerHTML=`<main class="shell">
  <header class="topbar">
   <a class="brand" href="./"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M7 29c4-6 8-9 13-9s9 3 13 9"/><path d="M9 13c4 4 7 6 11 6s8-2 11-6"/><circle cx="20" cy="20" r="16"/></svg></span><span class="brand-name">SignSense<small data-i18n="brandTag">PRIVATE STUDY DESK</small></span></a>
   <div class="session-meta"><span class="session-dot"></span><span data-i18n="onDevice">ON THIS DEVICE</span><span class="session-divider"></span><span data-i18n="noCloud">NO ACCOUNT Â· NO CLOUD INFERENCE</span></div>
  </header>
  <section class="welcome"></section>
  <div class="workbench">
   <nav class="nav-desktop" aria-label="Study modes">
    <b class="nav-brand">SignSense</b>
    <button class="tab active" data-tab="PDF" aria-current="page" id="workspace-pdf" data-action="workspace-pdf"><span class="nav-icon" aria-hidden="true">01</span><span data-i18n="handout">Handout</span><span class="nav-arrow" aria-hidden="true">â†—</span></button>
    <button class="tab" data-tab="Cards" id="workspace-cards" data-action="workspace-cards"><span class="nav-icon" aria-hidden="true">02</span><span data-i18n="cards">Cards</span><span class="nav-arrow" aria-hidden="true">â†—</span></button>
    <button class="tab" data-tab="Lecture" id="workspace-lecture" data-action="workspace-lecture"><span class="nav-icon" aria-hidden="true">03</span><span data-i18n="lecture">Lecture</span><span class="nav-arrow" aria-hidden="true">â†—</span></button>
    <button class="tab" data-tab="Graph" id="workspace-graph" data-action="workspace-graph"><span class="nav-icon" aria-hidden="true">04</span><span data-i18n="graph">Graph</span><span class="nav-arrow" aria-hidden="true">â†—</span></button>
    <button class="tab" data-tab="Settings" id="workspace-settings" data-action="workspace-settings"><span class="nav-icon" aria-hidden="true">05</span><span data-i18n="settings">Settings</span><span class="nav-arrow" aria-hidden="true">â†—</span></button>
    <aside class="sidebar" aria-label="Study tools" data-i18n-aria="studyTools">
     <div class="sidebar-section"><p class="eyebrow" data-i18n="workspaces">WORKSPACES</p><nav class="workspace-nav" aria-label="Study workspaces" data-i18n-aria="studyWorkspaces"></nav></div>
     <div class="material-card"><p class="eyebrow" data-i18n="onDesk">ON YOUR DESK</p><div class="material-stamp" aria-hidden="true"><svg viewBox="0 0 80 58"><path d="M8 44 22 27l9 9 13-20 27 28z"/><path d="M14 48h53"/><circle cx="60" cy="14" r="5"/></svg></div><strong data-i18n="fieldNotes">Field notes</strong><span data-i18n="fieldPages">TÃ¼rkiye Â· 2 pages</span><label class="upload upload-quiet"><span data-i18n="choosePdf">Choose a PDF</span><input type="file" accept=".pdf" id="pdf-file"></label></div>
     <details class="assist-details" id="assist-details"><summary><span class="assist-symbol" aria-hidden="true">âœ³</span><span><span data-i18n="handControls">Hand controls</span><small data-i18n="handControlsNote">Optional Â· on device</small></span><span class="summary-plus" aria-hidden="true">ï¼‹</span></summary><div id="assist-controls"></div></details>
     <p class="sidebar-note"><span class="lock-mark" aria-hidden="true">â—†</span> <span data-i18n="privacyNote">Your files and camera stay on this device.</span></p>
     <button type="button" class="access-open" aria-controls="a11y-panel" aria-expanded="false"><span data-i18n="accessibility">Accessibility</span></button>
    </aside>
   </nav>
   <section class="workspace" aria-label="Current study workspace" data-i18n-aria="currentWorkspace">
    <div class="summary-box" aria-label="Screen summary"><span class="summary-label" data-i18n="summaryDoc">DokÃ¼man</span><span class="summary-value" id="summary-value">Sayfa 1 / 2</span><div class="summary-buttons"><button type="button" class="btn-square" data-action="read-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg><span>Sesli oku</span></button><button type="button" class="btn-square" data-action="mark-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20h16M7 16l9-12 3 3-9 12H7z"/></svg><span>Vurgula</span></button><button type="button" class="btn-square" data-action="open-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Dosya aÃ§</span></button><button type="button" class="btn-square" data-action="controls-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 10v4"/></svg><span>Kontrol</span></button></div></div>
    <div class="workspace-top"><div class="workspace-title"><p class="eyebrow" data-i18n="workspaceEyebrow">FIELD NOTES / 01</p><strong id="mode">TÃ¼rkiye, in layers</strong><span id="hint">Select a passage to focus it</span></div><div class="workspace-tools"><button id="demo-start" class="demo-button" type="button"><span aria-hidden="true">â–¶</span> <span data-i18n="startDemo">Start demo</span> <kbd aria-hidden="true">F2</kbd></button><button id="demo-stop" class="demo-button demo-stop" type="button" aria-label="Stop demo" data-i18n-aria="demoStopAria" hidden><span data-i18n="stopPreview">Stop preview</span></button></div></div>
    <p id="demo-state" class="demo-state" role="status" hidden data-i18n="demoState">Demo is simulated; it never uses the camera.</p>
    <section id="reader" aria-label="PDF reader" data-i18n-aria="pdfReader"><article class="paper"><p class="eyebrow">FIELD NOTES Â· 01</p><h2>TÃ¼rkiye: a geography of connection</h2><p class="lede">A two page introduction to the places and landscapes that shape TÃ¼rkiye.</p><div class="text-lines"><p tabindex="0">TÃ¼rkiye connects southeastern Europe and western Asia across a varied landscape.</p><p tabindex="0">Its capital, Ankara, sits in the central Anatolian plateau.</p><p tabindex="0">Istanbul links the Bosporus and the two continents with a long history of trade.</p></div></article></section>
    <section id="cards" hidden><div class="flashcard"><span id="card-count">CARD 1 OF 3</span><h2 id="card-text">What is the capital of TÃ¼rkiye?</h2><p>Use Flip to reveal the answer.</p></div></section>
    <section id="lecture" hidden><div class="video-wrap"><video class="lesson" controls playsinline preload="auto" poster="./demo/cover.svg"><source src="./demo/lesson.mp4" type="video/mp4"><track kind="captions" src="./demo/lesson.vtt" srclang="en" label="English" default></video></div><p class="caption">A short original introduction to TÃ¼rkiyeâ€™s geography.</p><label class="upload upload-quiet"><span data-i18n="openVideo">Open a video</span><input type="file" accept="video/*" id="video-file"></label><p id="play-error" role="status"></p></section>
   </section>
  </div>
  <div class="actions" aria-label="Workspace actions" data-i18n-aria="workspaceActions"><button id="back" type="button"><span aria-hidden="true">â†</span> <span data-i18n="back">Back</span> <kbd aria-hidden="true">â†‘</kbd></button><button id="mark" type="button"><span aria-hidden="true">âœ³</span> <span data-i18n="highlightPassage">Highlight passage</span> <kbd aria-hidden="true">H</kbd></button><button id="flip" type="button" hidden>Flip <kbd aria-hidden="true">F</kbd></button><button id="next" type="button"><span data-i18n="next">Next</span> <span aria-hidden="true">â†’</span> <kbd aria-hidden="true">â†“</kbd></button></div>
 </main>`;
 let section='PDF',card=0,face=false,pdfUrl:string|undefined,videoUrl:string|undefined,pdfLoad:Promise<boolean>|undefined;
 const q=<T extends HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const reportReplacement=(message:string,tone:'info'|'success'|'error'='error')=>{
  // The toast carries the live region message; keep the inline slot clear so
  // errors are not announced (or matched by text) twice.
  q('#replacement-status').textContent='';
  if(message)toast(message,{tone});
 };
 const reportSnapshot=(message:string,tone:'success'|'error')=>{
  q('#snapshot-status').textContent=message;
  toast(message,{tone});
 };
 const setTab=(tab:string)=>{if(section==='Lecture'&&tab!=='Lecture')lecture.leave();section=tab;root.dataset.tab=tab;delete root.dataset.switchMenu;root.querySelectorAll('.tab').forEach(b=>{const active=(b as HTMLElement).dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});q('#reader').hidden=tab!=='PDF';q('#cards').hidden=tab!=='Cards';q('#lecture').hidden=tab!=='Lecture';q('#mode').textContent=tab==='PDF'?'TÃ¼rkiye, in layers':tab==='Cards'?t('Flashcards','Kartlar'):tab==='Lecture'?t('Lecture','Ders'):tab==='Graph'?'y = xÂ² âˆ’ 4':tab==='Settings'?t('Turkish','TÃ¼rkÃ§e')+' Â· '+'Fahrettin':tab;q('#hint').textContent=tab==='PDF'?t('Select a passage to focus it','Odaklamak iÃ§in bir pasaj seÃ§in'):tab==='Cards'?t('Flip a card to check your answer.','YanÄ±tÄ± gÃ¶rmek iÃ§in kartÄ± Ã§evirin.'):!video.poster?t('Local video','Yerel video'):t('A short captioned lesson','AltyazÄ±lÄ± kÄ±sa bir ders');q<HTMLButtonElement>('.actions #back').hidden=tab==='Lecture';q<HTMLButtonElement>('.actions #next').hidden=tab==='Lecture';q<HTMLButtonElement>('#mark').hidden=tab!=='PDF';q<HTMLButtonElement>('.actions #flip').hidden=tab==='PDF';const summaryLabel=q<HTMLSpanElement>('.summary-label');const summaryValue=q<HTMLSpanElement>('#summary-value');const summaryButtons=q('.summary-buttons');switch(tab){case'PDF':summaryLabel.textContent=t('DokÃ¼man','DokÃ¼man');summaryValue.textContent='Sayfa 1 / 2';summaryButtons.innerHTML='<button type="button" class="btn-square" data-action="read-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg><span>'+t('Read PDF page','PDF sayfasÄ±nÄ± oku')+'</span></button><button type="button" class="btn-square" data-action="mark-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20h16M7 16l9-12 3 3-9 12H7z"/></svg><span>'+t('Highlight passage','PasajÄ± iÅŸaretle')+'</span></button><button type="button" class="btn-square" data-action="open-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>'+t('Open file','Dosya aÃ§')+'</span></button><button type="button" class="btn-square" data-action="controls-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 10v4"/></svg><span>'+t('Controls','Kontrol')+'</span></button>';break;case'Cards':summaryLabel.textContent=t('Cards','Kartlar');summaryValue.textContent=t('{n} / {m} cards','{n} / {m} kart').replace('{n}','1').replace('{m}','3');summaryButtons.innerHTML='<button type="button" class="btn-square" data-action="my-cards"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 8h12v12H8zM4 16V4h12"/></svg><span>'+t('My cards','KartlarÄ±m')+'</span></button><button type="button" class="btn-square" data-action="new-card"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>'+t('New card','Yeni kart')+'</span></button><button type="button" class="btn-square" data-action="read-pdf"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg><span>'+t('Read PDF page','PDF sayfasÄ±nÄ± oku')+'</span></button>';break;case'Lecture':summaryLabel.textContent=t('Lecture','Ders');summaryValue.textContent='Ders Â· 00:12';summaryButtons.innerHTML='<button type="button" class="btn-square" data-action="play-lecture"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg><span>'+t('Play','Oynat')+'</span></button><button type="button" class="btn-square" data-action="transcript-lecture"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 8h12v12H8zM4 16V4h12"/></svg><span>'+t('Transcript','Transkript')+'</span></button><button type="button" class="btn-square" data-action="save-lecture"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20h16M7 16l9-12 3 3-9 12H7z"/></svg><span>'+t('Save','Kaydet')+'</span></button>';break;case'Graph':summaryLabel.textContent=t('Graph','Grafik');summaryValue.textContent='y = xÂ² âˆ’ 4';summaryButtons.innerHTML='<button type="button" class="btn-square" data-action="play-graph"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg><span>'+t('Play','Oynat')+'</span></button><button type="button" class="btn-square" data-action="listen-graph"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg><span>'+t('Listen','Dinle')+'</span></button><button type="button" class="btn-square" data-action="graph-settings"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 17h16M9 4v6M15 14v6"/></svg><span>'+t('Settings','Ayarlar')+'</span></button>';break;case'Settings':summaryLabel.textContent=t('Settings','Ayarlar');summaryValue.textContent=t('Turkish','TÃ¼rkÃ§e')+' Â· '+'Fahrettin';summaryButtons.innerHTML='<button type="button" class="btn-square" data-action="voices"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg><span>'+t('Voices','Sesler')+'</span></button><button type="button" class="btn-square" data-action="controls-settings"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 10v4"/></svg><span>'+t('Controls','Kontrol')+'</span></button><button type="button" class="btn-square" data-action="export-settings"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg><span>'+t('Export','DÄ±ÅŸa aktar')+'</span></button>';break;}
   // The footer is shared. An empty card deck must not disable lecture playback or PDF navigation.
   for(const button of root.querySelectorAll<HTMLButtonElement>('.actions #flip,.actions #next,.actions #back')){
     button.disabled=tab==='Cards'&&deck.isEmpty();
   }
   q<HTMLButtonElement>('.actions #flip').innerHTML=tab==='Lecture'?t('Play / pause <kbd>F</kbd>','Oynat / duraklat <kbd>F</kbd>'):t('Flip <kbd>F</kbd>','Ã‡evir <kbd>F</kbd>');};
 root.querySelectorAll<HTMLElement>('.tab').forEach(b=>{const tab=b.dataset.tab!;b.id=`workspace-${tab.toLowerCase()}`;b.dataset.action=`workspace-${tab.toLowerCase()}`;b.addEventListener('click',()=>setTab(tab));});

 const host = q('#reader');
 const reader = mountReader(host,file=>replaceSource(file));
 const deck=mountCards(q('#cards'),reader);
 const marks=createMarks();
 type OcrEditSession={layer:HTMLElement;toolbar:HTMLElement;editButton:HTMLButtonElement;page:number;pageTexts:{page:number;text:string[]}[];valid:()=>boolean};
 let ocrEditSession:OcrEditSession|undefined;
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
   const openEditor=root.querySelector<HTMLDialogElement>('#ocr-editor');
   if(openEditor?.open)openEditor.close();
   observer?.disconnect();
   observer = undefined;
   for (const render of renders.values()) render.cancel();
   renders.clear();
   // The loading task owns the document transport and PDF worker.
   const previous = task;
   task = undefined;
   if (previous) void previous.destroy().catch(() => {});
   setMarkable(false);
   host.dataset.loading = 'false';
   host.removeAttribute('aria-busy');
   for (const el of host.querySelectorAll('.pdf-loading-bar,.pdf-skeleton')) el.remove();
   host.replaceChildren();
 };
 const clearReaderLoading = () => {
   for (const el of host.querySelectorAll('.pdf-loading-bar,.pdf-skeleton')) el.remove();
 };
 const setReaderLoading = (loading: boolean) => {
   host.dataset.loading = String(loading);
   host.setAttribute('aria-busy', String(loading));
   clearReaderLoading();
   if (!loading) return;
   // Keep an already-visible, previously rendered document in place while a
   // replacement loads. The static fallback markup does not count as rendered.
   const keepExisting = host.querySelector('.pdf-page,.text-lines [data-passage]');
   if (!keepExisting) host.replaceChildren();
   const bar = document.createElement('div');
   bar.className = 'pdf-loading-bar';
   bar.setAttribute('aria-hidden', 'true');
   host.prepend(bar);
   if (keepExisting) return;
   const skeleton = document.createElement('div');
   skeleton.className = 'pdf-skeleton';
   skeleton.setAttribute('aria-hidden', 'true');
   const label = document.createElement('p');
   label.className = 'pdf-skeleton-label';
   label.textContent = t('Opening documentâ€¦', 'Belge aÃ§Ä±lÄ±yorâ€¦');
   skeleton.append(label);
   for (let i = 0; i < 2; i++) {
     const page = document.createElement('div');
     page.className = 'pdf-skeleton-page';
     skeleton.append(page);
   }
   host.append(skeleton);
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
     reportReplacement(t('Could not render this page','Bu sayfa oluÅŸturulamadÄ±'), 'error');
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
       label.textContent = t('Image-only page','YalnÄ±zca gÃ¶rsel sayfa');
       label.className = 'scan-label';
       target.append(label);
       const limitation=document.createElement('p');
       limitation.className='scan-limitations';
       limitation.textContent=t('Text extraction is unavailable. This page cannot be reflowed or highlighted.','Metin Ã§Ä±karÄ±mÄ± kullanÄ±lamÄ±yor. Bu sayfa yeniden akÄ±tÄ±lamaz veya iÅŸaretlenemez.');
              target.append(limitation);
       const ocrButton=mountOcrButton(canvas,n,(text)=>{
         if(!valid())return;
         const lines=text.split(/\n+/).map(line=>line.trim()).filter(Boolean);
         if(!lines.length)return;
         label.remove();limitation.remove();ocrButton.remove();
         const entry=pageTexts.find(page=>page.page===n);
         if(entry)entry.text=lines;else pageTexts.push({page:n,text:lines});
         const layer=document.createElement('div');
         layer.className='text-lines';
         let ordinal=0;
         for(const line of lines){
           const p=document.createElement('p');
           p.textContent=line;p.tabIndex=-1;p.dataset.page=String(n);
           p.dataset.passage=generation+':'+n+':'+(++ordinal);
           p.dataset.line=String(ordinal-1);
           p.onfocus=p.onclick=()=>reader.go(p.dataset.passage!);
           layer.append(p);
         }
         attachOcrEditing(layer,n,pageTexts,valid);
         canvas.after(layer);
         canvas.setAttribute('aria-hidden','true');
         canvas.removeAttribute('aria-label');
         canvas.classList.remove('focused');
         canvas.removeAttribute('aria-current');
         canvas.tabIndex=-1;
         delete canvas.dataset.passage;
         delete canvas.dataset.scan;
         canvas.onfocus=canvas.onclick=null;
         getA11y()?.pdf?.setPages(pageTexts);
         if(pendingResume){showResumeDialog(pendingResume.fileKey,pendingResume.pos);pendingResume=undefined;}else{reader.go(layer.firstElementChild!.getAttribute('data-passage')!);}
         toast(t('Page {n} is now readable and highlightable.','{n}. sayfa artÄ±k okunabilir ve iÅŸaretlenebilir.').replace('{n}',String(n)),{tone:'success'});
       });
       target.append(ocrButton);
       canvas.dataset.passage = `${generation}:${n}:1`;
       canvas.dataset.scan = 'true';
       canvas.tabIndex = -1;
       canvas.setAttribute('aria-label', t('Image-only page ','YalnÄ±zca gÃ¶rsel sayfa ')+n);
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
   // Otomatik okuma varsayÄ±lan olarak kapalÄ±dÄ±r; yalnÄ±zca kullanÄ±cÄ± aÃ§tÄ±ysa ilk sayfa okunur.
   if(pageTexts.length&&transcript&&a11y?.autoRead.enabled()){transcript.readCurrent();}
   return {observer,renders};
   } catch(error) {observer?.disconnect();for(const render of renders.values())render.cancel();throw error;}
   finally {if(!valid())observer?.disconnect();}
 };
 const openPdf = async (url:string,autoGo=true):Promise<boolean> => {
   const ticket=++request,owner=pdfjs.getDocument(url),target=document.createElement('div');
   setReaderLoading(true);
   try {
     const doc=await owner.promise;
     if(ticket!==request){await owner.destroy();return false;}
     const staged=await drawDoc(doc,owner,target,ticket);
     if(!staged||ticket!==request){if(staged)staged.observer?.disconnect();await owner.destroy();return false;}
     releasePdf();task=owner;observer=staged.observer;
     renders=staged.renders;
     host.replaceChildren(...target.childNodes);marks.clear();deck.clearMine();renderMarks();
     if(autoGo){reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);host.scrollTo({top:0,behavior:'instant'});}
     setReaderLoading(false);
     return true;
   }catch{await owner.destroy().catch(()=>{});if(ticket===request){setReaderLoading(false);reportReplacement(t('Could not open document','Belge aÃ§Ä±lamadÄ±'),'error');}return false;}
 };
 const replaceSource=async(file:File|string):Promise<boolean>=>{
   reportReplacement('');
   if(typeof file==='string'){
     const paragraphs=file.trim().split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
     if(!paragraphs.length){reportReplacement(t('Enter some text','Biraz metin girin'),'error');return false;}
     ++request;releasePdf();const layer=document.createElement('div');layer.className='text-lines';
     paragraphs.forEach((text,i)=>{const p=document.createElement('p');p.textContent=text;p.dataset.page='1';p.dataset.passage=generation+':1:'+(i+1);p.tabIndex=-1;p.onclick=p.onfocus=()=>reader.go(p.dataset.passage!);layer.append(p);});
     host.append(layer);marks.clear();deck.clearMine();renderMarks();reader.view('reading');if(pendingResume){showResumeDialog(pendingResume.fileKey,pendingResume.pos);pendingResume=undefined;}else{reader.go(layer.firstElementChild!.getAttribute('data-passage')!);}
     if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=undefined;
     toast(t('Document opened.','Belge aÃ§Ä±ldÄ±.'),{tone:'success'});
     return true;
   }
   const url=URL.createObjectURL(file),ok=await openPdf(url,false);
   if(ok){if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=url;deck.clearMine();const fileKey=fileKeyFor(file);currentFileKey=fileKey;const pos=getPosition(fileKey);if(pos&&isResumeEnabled()){pendingResume={fileKey,pos};}else{reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);host.scrollTo({top:0,behavior:'instant'});}toast(t('Document opened.','Belge aÃ§Ä±ldÄ±.'),{tone:'success'});}else URL.revokeObjectURL(url);return ok;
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
     }else if(section==='Cards'){deck.move(command);}else if(section==='Lecture'&&command==='flip'){const v=q<HTMLVideoElement>('video.lesson');if(v.paused)v.play().catch(()=>q('#play-error').textContent=t('Playback was blocked. Press Play on the video to retry.','Oynatma engellendi. Yeniden denemek iÃ§in videodaki Oynat dÃ¼ÄŸmesine basÄ±n.'));else v.pause();}};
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
 tools.innerHTML='<button id="saved-passages" data-action="saved-passages" data-i18n="savedPassages">Saved passages</button><button id="paste-text" data-action="paste-text" data-i18n="pasteText">Paste text</button><button id="undo-highlight" data-action="undo-highlight" data-i18n="undoHighlight">Undo highlight change</button><p data-i18n="passagesNote">Passages are saved for this session only. PDF extraction may omit text or change reading order; scanned pages cannot be highlighted.</p><p id="replacement-status" role="status"></p><section id="saved-panel" hidden><h2 id="saved-heading" tabindex="-1" data-i18n="savedPassages">Saved passages</h2><label><span data-i18n="findSaved">Find in saved passages</span><input id="saved-filter" type="search" maxlength="120" autocomplete="off"></label><p id="saved-filter-count" role="status" aria-live="polite"></p><ul id="saved-list"></ul><p id="saved-empty" class="saved-empty" data-i18n="savedEmpty" hidden>No saved passages yet. Select a passage and choose Highlight passage.</p><button id="close-saved" data-action="close-saved" data-i18n="closeSaved">Close saved passages</button></section><dialog id="paste-dialog" aria-label="Paste text" data-i18n-aria="pasteText"><label><span data-i18n="passageText">Passage text</span><textarea id="passage-text"></textarea></label><button id="use-text" data-action="use-text" data-i18n="useText">Use text</button><button id="cancel-paste" data-i18n="cancel">Cancel</button></dialog><dialog id="replace-dialog" aria-label="Replace document" data-i18n-aria="replaceDocument"><p data-i18n="replaceConfirm">Replace this document? Saved passages will be cleared after a successful replacement.</p><button id="confirm-replace" data-i18n="replaceDocument">Replace document</button><button id="cancel-replace" data-i18n="cancel">Cancel</button></dialog>';
 tools.insertAdjacentHTML('beforeend','<dialog id="card-editor" aria-label="Make card" data-i18n-aria="makeCard"><label><span data-i18n="question">Question</span><input id="card-question"></label><label><span data-i18n="answer">Answer</span><textarea id="card-answer"></textarea></label><p id="card-source"></p><p id="card-error" role="alert"></p><button id="save-card" data-i18n="saveCard">Save card</button><button id="cancel-card" data-i18n="cancel">Cancel</button></dialog>');
 tools.insertAdjacentHTML('beforeend','<dialog id="ocr-editor" aria-labelledby="ocr-editor-title" aria-describedby="ocr-editor-hint"><h2 id="ocr-editor-title" data-i18n="editOcrTitle">Edit recognized text</h2><p id="ocr-editor-hint" data-i18n="editOcrHint">Each line becomes a passage. Correct mistakes, remove lines, or add new ones; existing passage links and highlights stay with their lines.</p><label><span data-i18n="editOcrLabel">Page text</span><textarea id="ocr-editor-text" maxlength="50000" spellcheck="true" autocomplete="off"></textarea></label><p id="ocr-editor-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" id="save-ocr-edit" data-action="save-ocr-edit" data-i18n="saveChanges">Save changes</button><button type="button" id="cancel-ocr-edit" data-action="cancel-ocr-edit" data-i18n="cancel">Cancel</button></div></dialog>');
 tools.insertAdjacentHTML('beforeend','<dialog id="resume-dialog" aria-labelledby="resume-title" aria-describedby="resume-desc"><h2 id="resume-title" data-i18n="resumeTitle">Resume reading</h2><p id="resume-desc" data-i18n="resumePrompt">Return to page {page}?</p><p id="resume-preview" class="resume-preview"></p><div class="dialog-actions"><button type="button" id="resume-resume" data-action="resume-resume" data-i18n="resumeResume">Resume</button><button type="button" id="resume-restart" data-action="resume-restart" data-i18n="resumeRestart">Start from beginning</button><button type="button" id="resume-forget" data-action="resume-forget" data-i18n="resumeForget">Forget position</button></div></dialog>');
  host.before(tools);
 const sessionTools=document.createElement('div');sessionTools.className='sidebar-section session-tools';
 sessionTools.innerHTML='<p class="eyebrow" data-i18n="session">SESSION</p><button id="snapshot-export" data-action="snapshot-export" type="button" data-i18n="exportSession">Export session</button><label class="snapshot-import"><span data-i18n="importSession">Import session</span><input id="snapshot-import" type="file" accept="application/json,.json"></label><div class="handout-find"><label><span data-i18n="findHandout">Find in handout</span><input id="find-handout" type="search" maxlength="120" autocomplete="off"></label><div class="find-row"><button id="find-handout-prev" type="button" data-i18n="previous">Previous</button><button id="find-handout-next" type="button" data-i18n="nextMatch">Next</button></div><span id="find-handout-count" role="status" aria-live="polite"></span></div><p id="snapshot-status" role="status" aria-live="polite"></p>';
 root.querySelector('.sidebar')?.append(sessionTools);
 const copy:Record<string,[string,string]>={
  brandTag:['PRIVATE STUDY DESK','Ã–ZEL Ã‡ALIÅžMA MASASI'],
  onDevice:['ON THIS DEVICE','BU CÄ°HAZDA'],
  noCloud:['NO ACCOUNT Â· NO CLOUD INFERENCE','HESAP YOK Â· BULUT Ã‡IKARIMI YOK'],
  welcomeEyebrow:['A QUIETER WAY TO STUDY','DAHA SAKÄ°N BÄ°R Ã‡ALIÅžMA YOLU'],
  studyDesk:['Study desk','Ã‡alÄ±ÅŸma masasÄ±'],
  welcomeSub:['A handout, three cards, one short lecture. Kept on this device.','Bir broÅŸÃ¼r, Ã¼Ã§ kart, kÄ±sa bir ders. Bu cihazda saklanÄ±r.'],
  fieldNote:['FIELD NOTE 01','SAHA NOTU 01'],
  studyTools:['Study tools','Ã‡alÄ±ÅŸma araÃ§larÄ±'],
  workspaces:['WORKSPACES','Ã‡ALIÅžMA ALANLARI'],
  studyWorkspaces:['Study workspaces','Ã‡alÄ±ÅŸma alanlarÄ±'],
  handout:['Handout','BroÅŸÃ¼r'],
  cards:['Cards','Kartlar'],
  lecture:['Lecture','Ders'],
  onDesk:['ON YOUR DESK','MASANIZDA'],
  fieldNotes:['Field notes','Saha notlarÄ±'],
  fieldPages:['TÃ¼rkiye Â· 2 pages','TÃ¼rkiye Â· 2 sayfa'],
  choosePdf:['Choose a PDF','PDF seÃ§'],
  handControls:['Hand controls','El kontrolleri'],
  handControlsNote:['Optional Â· on device','Ä°steÄŸe baÄŸlÄ± Â· cihazda'],
  privacyNote:['Your files and camera stay on this device.','DosyalarÄ±nÄ±z ve kameranÄ±z bu cihazda kalÄ±r.'],
  accessibility:['Accessibility','EriÅŸilebilirlik'],
  currentWorkspace:['Current study workspace','GeÃ§erli Ã§alÄ±ÅŸma alanÄ±'],
  workspaceEyebrow:['FIELD NOTES / 01','SAHA NOTLARI / 01'],
  startDemo:['Start demo','Demoyu baÅŸlat'],
  demoStopAria:['Stop demo','Demoyu durdur'],
  stopPreview:['Stop preview','Ã–nizlemeyi durdur'],
  demoState:['Demo is simulated; it never uses the camera.','Demo simÃ¼le edilir; kamerayÄ± asla kullanmaz.'],
  pdfReader:['PDF reader','PDF okuyucu'],
  openVideo:['Open a video','Video aÃ§'],
  workspaceActions:['Workspace actions','Ã‡alÄ±ÅŸma alanÄ± eylemleri'],
  back:['Back','Geri'],
  highlightPassage:['Highlight passage','PasajÄ± iÅŸaretle'],
  next:['Next','Ä°leri'],
  savedPassages:['Saved passages','Ä°ÅŸaretli pasajlar'],
  pasteText:['Paste text','Metin yapÄ±ÅŸtÄ±r'],
  editOcrTitle:['Edit recognized text','TanÄ±nan metni dÃ¼zenle'],
  editOcrHint:['Each line becomes a passage. Correct mistakes, remove lines, or add new ones; existing passage links and highlights stay with their lines.','Her satÄ±r bir pasaja dÃ¶nÃ¼ÅŸÃ¼r. HatalarÄ± dÃ¼zeltin, satÄ±rlarÄ± kaldÄ±rÄ±n veya yeni satÄ±r ekleyin; mevcut pasaj baÄŸlantÄ±larÄ± ve iÅŸaretler kendi satÄ±rlarÄ±nda kalÄ±r.'],
  editOcrLabel:['Page text','Sayfa metni'],
  saveChanges:['Save changes','DeÄŸiÅŸiklikleri kaydet'],
  undoHighlight:['Undo highlight change','Ä°ÅŸaretleme deÄŸiÅŸikliÄŸini geri al'],
  savedEmpty:['No saved passages yet. Select a passage and choose Highlight passage.','HenÃ¼z iÅŸaretli pasaj yok. Bir pasaj seÃ§ip PasajÄ± iÅŸaretle seÃ§eneÄŸini seÃ§in.'],
  passagesNote:['Passages are saved for this session only. PDF extraction may omit text or change reading order; scanned pages cannot be highlighted.','Pasajlar yalnÄ±z bu oturum iÃ§in saklanÄ±r. PDF metin Ã§Ä±karÄ±mÄ± metni atlayabilir veya okuma sÄ±rasÄ±nÄ± deÄŸiÅŸtirebilir; taranmÄ±ÅŸ sayfalar iÅŸaretlenemez.'],
  findSaved:['Find in saved passages','Ä°ÅŸaretli pasajlarda bul'],
  closeSaved:['Close saved passages','Ä°ÅŸaretli pasajlarÄ± kapat'],
  passageText:['Passage text','Pasaj metni'],
  useText:['Use text','Metni kullan'],
  cancel:['Cancel','Ä°ptal'],
  replaceDocument:['Replace document','Belgeyi deÄŸiÅŸtir'],
  replaceConfirm:['Replace this document? Saved passages will be cleared after a successful replacement.','Bu belge deÄŸiÅŸtirilsin mi? BaÅŸarÄ±lÄ± bir deÄŸiÅŸtirmeden sonra iÅŸaretli pasajlar temizlenir.'],
  makeCard:['Make card','Kart oluÅŸtur'],
  question:['Question','Soru'],
  answer:['Answer','Cevap'],
  saveCard:['Save card','KartÄ± kaydet'],
  session:['SESSION','OTURUM'],
  exportSession:['Export session','Oturumu dÄ±ÅŸa aktar'],
  importSession:['Import session','Oturumu iÃ§e aktar'],
  findHandout:['Find in handout','BroÅŸÃ¼rde bul'],
  previous:['Previous','Ã–nceki'],
  nextMatch:['Next','Sonraki'],
  resumeTitle:['Resume reading','Okumaya devam et'],
  resumePrompt:['Return to page {page}?','{page}. sayfaya dÃ¶nÃ¼lsÃ¼n mÃ¼?'],
  resumeResume:['Resume','Devam et'],
  resumeRestart:['Start from beginning','BaÅŸtan baÅŸla'],
  resumeForget:['Forget position','Konumu unut'],
  updateAvailable:['Update available','GÃ¼ncelleme mevcut'],
  newVersion:['New version','Yeni sÃ¼rÃ¼m'],
  updateDownload:['Download','Ä°ndir'],
  updateSkip:['Skip','GeÃ§'],
  updateLater:['Later','Daha sonra'],
 };
 const localizeStatic=()=>{
  for(const el of root.querySelectorAll<HTMLElement>('[data-i18n]')){const s=copy[el.dataset.i18n!];if(s)el.textContent=t(s[0],s[1]);}
  for(const el of root.querySelectorAll<HTMLElement>('[data-i18n-aria]')){const s=copy[el.dataset.i18nAria!];if(s)el.setAttribute('aria-label',t(s[0],s[1]));}
 };
 localizeStatic();
 const editor=q<HTMLDialogElement>('#card-editor');q<HTMLButtonElement>('#cancel-card').dataset.action='cancel-card';q<HTMLButtonElement>('#save-card').dataset.action='save-card';q('#cancel-card').onclick=()=>editor.close();q('#save-card').onclick=()=>{const question=q<HTMLInputElement>('#card-question').value.trim(),answer=q<HTMLTextAreaElement>('#card-answer').value.trim();if(!question||!answer){q('#card-error').textContent=t('Enter a question and answer.','Bir soru ve cevap girin.');return;}if(editor.dataset.source){deck.add({question,answer,sourceId:editor.dataset.source});delete editor.dataset.source;}editor.close();q('#saved-panel').hidden=true;delete root.dataset.switchSaved;setTab('Cards');};
 const ocrEditor=q<HTMLDialogElement>('#ocr-editor');
 const ocrText=q<HTMLTextAreaElement>('#ocr-editor-text');
 const ocrError=q('#ocr-editor-error');
 const clearOcrError=()=>{ocrError.hidden=true;ocrError.textContent='';delete ocrError.dataset.code;ocrText.removeAttribute('aria-invalid');};
 ocrText.addEventListener('input',clearOcrError);
 q('#cancel-ocr-edit').onclick=()=>ocrEditor.close();
 q('#save-ocr-edit').onclick=()=>saveOcrEdit();
 ocrEditor.addEventListener('close',()=>{
   const returnFocus=ocrEditSession?.editButton;
   ocrEditSession=undefined;
   clearOcrError();
   if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus();
 });
 const focusPassage=()=>host.querySelector<HTMLElement>('[aria-current=true]')?.focus();
 const closeSaved=()=>{q('#saved-panel').hidden=true;delete root.dataset.switchSaved;focusPassage();};
 const handoutElements=()=>Array.from(host.querySelectorAll<HTMLElement>('[data-passage]:not([data-scan=true])'));
 let findQuery='',savedQuery='';
 const findInput=q<HTMLInputElement>('#find-handout');
 const savedFilter=q<HTMLInputElement>('#saved-filter');
 let findMatches:HTMLElement[]=[],findIndex=0;
 const applySearchMarks=()=>{for(const el of handoutElements())highlightTerms(el,findQuery);};
 const findCount=q('#find-handout-count');
 const updateFindCount=()=>{
   if(!findQuery.trim()){findCount.textContent='';findCount.dataset.empty='false';return;}
   findCount.dataset.empty=String(!findMatches.length);
   findCount.textContent=findMatches.length?t(`${findIndex+1} of ${findMatches.length}`,`${findIndex+1} / ${findMatches.length}`):t('No matches','EÅŸleÅŸme yok');
 };
 const runFind=(jump:boolean)=>{
   findQuery=findInput.value;
   const needle=foldSearchText(findQuery).trim();
   findMatches=needle?handoutElements().filter(el=>foldSearchText(el.textContent??'').includes(needle)):[];
   findIndex=0;
   applySearchMarks();updateFindCount();
   if(jump&&findMatches.length){setTab('PDF');reader.go(findMatches[0].dataset.passage!);}
 };
 const stepFind=(delta:1|-1)=>{
   if(findMatches.length<2)return;
   findIndex=(findIndex+delta+findMatches.length)%findMatches.length;
   setTab('PDF');reader.go(findMatches[findIndex].dataset.passage!);updateFindCount();
 };
 findInput.addEventListener('input',()=>runFind(true));
 q('#find-handout-prev').onclick=()=>stepFind(-1);q('#find-handout-next').onclick=()=>stepFind(1);
 function renderMarks(){
   const saved=marks.list();
   for(const el of handoutElements()){
     const text=el.textContent??'';if(saved.some(p=>p.id===el.dataset.passage)){if(!el.querySelector('mark:not(.search-hit)')){const mark=document.createElement('mark');mark.textContent=text;el.replaceChildren(mark);}}else if(el.querySelector('mark:not(.search-hit)'))el.textContent=text;
   }
   applySearchMarks();
   q('#mark').setAttribute('aria-pressed',String(saved.some(p=>p.id===reader.current()?.id)));
   const list=q('#saved-list');list.replaceChildren();
   savedQuery=savedFilter.value;
   const needle=foldSearchText(savedQuery).trim();
   let shown=0;
   const filterCount=q('#saved-filter-count');
   for(const [index,passage] of saved.entries()){
     const item=document.createElement('li');
     const matches=!needle||foldSearchText(passage.text).includes(needle)||foldSearchText(`Page ${passage.page}`).includes(needle);
     if(matches)shown++;
     item.hidden=!matches;
     const excerpt=document.createElement('p');excerpt.textContent=t(`Saved item ${index+1}: Page ${passage.page}, ${passage.text}`,`Ä°ÅŸaretli Ã¶ÄŸe ${index+1}: Sayfa ${passage.page}, ${passage.text}`);
     if(savedQuery.trim())highlightTerms(excerpt,savedQuery,'saved-hit');
     const select=document.createElement('button');select.textContent=t(`Saved item ${index+1}`,`Ä°ÅŸaretli Ã¶ÄŸe ${index+1}`);select.setAttribute('aria-label',t(`Saved item ${index+1}: page ${passage.page}, ${passage.text}`,`Ä°ÅŸaretli Ã¶ÄŸe ${index+1}: sayfa ${passage.page}, ${passage.text}`));select.id='saved-item-'+passage.id;select.dataset.action='saved-item';select.onclick=()=>{root.dataset.switchSaved=passage.id;back.hidden=false;make.hidden=false;};const back=document.createElement('button');back.textContent=t('Return to passage','Pasaja dÃ¶n');back.id='return-'+passage.id;back.dataset.action='return-passage';back.hidden=root.dataset.switchActive==='true';back.onclick=()=>{setTab('PDF');reader.go(passage.id);closeSaved();};const make=document.createElement('button');make.textContent=t('Make card','Kart oluÅŸtur');make.id='make-card-'+passage.id;make.dataset.action='make-card';make.hidden=root.dataset.switchActive==='true';make.onclick=()=>{const editor=q<HTMLDialogElement>('#card-editor');q<HTMLInputElement>('#card-question').value=t(`What did you highlight on page ${passage.page}?`,`Sayfa ${passage.page} iÃ§in ne iÅŸaretlediniz?`);q<HTMLTextAreaElement>('#card-answer').value=passage.text;q('#card-source').textContent=t(`Page ${passage.page}: ${passage.text}`,`Sayfa ${passage.page}: ${passage.text}`);editor.dataset.source=passage.id;editor.showModal();};const remove=document.createElement('button');remove.textContent=t('Remove','KaldÄ±r');remove.onclick=()=>{const position=Array.from(list.children).indexOf(item);marks.toggle(passage);renderMarks();(list.children[position]?.querySelector('button')??q('#saved-heading')).focus();};item.append(excerpt,select,back,make,remove);list.append(item);
   }
   filterCount.dataset.empty=String(!!needle&&!shown);
   filterCount.textContent=!needle?'':shown?t(`${shown} of ${saved.length} saved passages`,`${saved.length} iÅŸaretli pasajdan ${shown} tanesi`):t('No matching saved passages','EÅŸleÅŸen iÅŸaretli pasaj yok');
   q('#saved-empty').hidden=saved.length>0;
 }
 function showOcrError(code:'empty'|'many'|'gone',message:string){
  ocrError.hidden=false;ocrError.textContent=message;ocrError.dataset.code=code;ocrText.setAttribute('aria-invalid','true');ocrText.focus();
 }
 const localizeOcrError=()=>{
  if(ocrError.hidden)return;
  const messages={empty:t('Enter at least one line of text.','En az bir satÄ±r metin girin.'),many:t('Too many lines (maximum 500).','Ã‡ok fazla satÄ±r (en fazla 500).'),gone:t('This page is no longer available.','Bu sayfa artÄ±k kullanÄ±lamÄ±yor.')};
  const code=ocrError.dataset.code as keyof typeof messages|undefined;
  if(code&&messages[code])ocrError.textContent=messages[code];
 };
 function openOcrEditor(session:OcrEditSession){
  ocrEditSession=session;
  const lines=Array.from(session.layer.querySelectorAll<HTMLParagraphElement>('p[data-passage]')).map(p=>p.textContent??'');
  ocrText.value=lines.join('\n');
  clearOcrError();
  ocrEditor.showModal();
  ocrText.focus();
  ocrText.setSelectionRange(0,0);
 }
 function saveOcrEdit(){
  const session=ocrEditSession;
  if(!session||!session.valid())return;
  const lines=normalizeOcrLines(ocrText.value);
  if(!lines.length){showOcrError('empty',t('Enter at least one line of text.','En az bir satÄ±r metin girin.'));return;}
  if(lines.length>500){showOcrError('many',t('Too many lines (maximum 500).','Ã‡ok fazla satÄ±r (en fazla 500).'));return;}
  if(!applyOcrEdit(session,lines)){showOcrError('gone',t('This page is no longer available.','Bu sayfa artÄ±k kullanÄ±lamÄ±yor.'));return;}
  const page=session.page;
  ocrEditor.close();
  toast(t('Page {n} text updated.','{n}. sayfa metni gÃ¼ncellendi.').replace('{n}',String(page)),{tone:'success'});
 }
 function applyOcrEdit(session:OcrEditSession,lines:string[]):boolean{
  if(!session.valid())return false;
  const {layer,toolbar,page,pageTexts}=session;
  const oldEls=Array.from(layer.querySelectorAll<HTMLParagraphElement>('p[data-passage]'));
  const oldLines=oldEls.map(el=>el.textContent??'');
  const plan=planLineEdits(oldLines,lines);
  const activeId=layer.querySelector<HTMLElement>('[aria-current=true]')?.dataset.passage;
  const firstId=oldEls[0]?.dataset.passage??`${generation}:${page}:1`;
  const cut=firstId.lastIndexOf(':');
  const prefix=cut>=0?firstId.slice(0,cut+1):`${generation}:${page}:`;
  const usedIds=new Set(oldEls.map(el=>el.dataset.passage!));
  let ordinal=Number(layer.dataset.nextOrdinal??'')||0;
  if(!ordinal)ordinal=oldEls.reduce((max,el)=>{const id=el.dataset.passage??'';const value=Number(id.slice(id.lastIndexOf(':')+1));return Number.isFinite(value)?Math.max(max,value):max;},0)+1;
  const kept=new Map<string,string>();
  const newEls=plan.map(({newIndex,oldIndex},index)=>{
   let p:HTMLParagraphElement;
   if(oldIndex!==null)p=oldEls[oldIndex];
   else{
    let id:string;
    do{id=prefix+(ordinal++);}while(usedIds.has(id));
    usedIds.add(id);
    p=document.createElement('p');
    p.dataset.passage=id;
   }
   p.textContent=lines[newIndex];
   p.dataset.page=String(page);
   p.dataset.line=String(index);
   p.tabIndex=-1;
   p.onfocus=p.onclick=()=>reader.go(p.dataset.passage!);
   if(oldIndex!==null)kept.set(p.dataset.passage!,lines[newIndex]);
   return p;
  });
  layer.dataset.nextOrdinal=String(ordinal);
  layer.replaceChildren(...newEls,toolbar);
  const entry=pageTexts.find(item=>item.page===page);
  if(entry)entry.text=[...lines];else pageTexts.push({page,text:[...lines]});
  marks.syncPage(page,kept);
  renderMarks();
  runFind(false);
  deck.updateSourceTexts(kept);
  getA11y()?.pdf?.setPages(pageTexts);
  const targetId=activeId&&newEls.some(p=>p.dataset.passage===activeId)?activeId:newEls[0]?.dataset.passage;
  if(targetId)reader.go(targetId);
  return true;
 }
 function attachOcrEditing(layer:HTMLElement,page:number,pageTexts:{page:number;text:string[]}[],valid:()=>boolean){
  const toolbar=document.createElement('div');toolbar.className='ocr-page-tools';
  const editButton=document.createElement('button');
  editButton.type='button';editButton.id=`ocr-edit-${page}`;editButton.className='ocr-edit-button';editButton.dataset.action='edit-ocr-text';
  const localizeEdit=()=>{
   editButton.textContent=t('Edit text','Metni dÃ¼zenle');
   editButton.setAttribute('aria-label',t(`Edit recognized text on page ${page}`,`Sayfa ${page} metnini dÃ¼zenle`));
  };
  localizeEdit();
  const stopLocalize=onUiLangChange(()=>{
   if(!editButton.isConnected){stopLocalize();return;}
   localizeEdit();
  });
  editButton.onclick=()=>{
   if(!valid()||!editButton.isConnected)return;
   openOcrEditor({layer,toolbar,editButton,page,pageTexts,valid});
  };
  toolbar.append(editButton);
  layer.append(toolbar);
 }
 savedFilter.addEventListener('input',renderMarks);
 host.addEventListener('passagechange',()=>{q('#mark').setAttribute('aria-pressed',String(marks.list().some(p=>p.id===reader.current()?.id)));scheduleSavePosition();});
 q('#saved-passages').onclick=()=>{renderMarks();q('#saved-panel').hidden=false;q('#saved-heading').focus();};q('#close-saved').onclick=closeSaved;
 q('#undo-highlight').onclick=()=>{marks.undo();renderMarks();};
 q<HTMLButtonElement>('#snapshot-export').onclick=()=>{
   try{
     const a11y=getA11y(),passage=reader.current();
     const snapshot=createSnapshot({
       marks:marks.list(),cards:deck.myCards(),
       reading:{tab:section as SnapshotTab,passageId:passage?.id??null,page:passage?.page??null},
       graph:currentGraphSnapshot(),
       preferences:{uiLang:getUiLang(),autoRead:a11y?.autoRead.enabled()??false,voice:a11y?.tts.selectedVoice()||null},
     });
     downloadSnapshot(snapshot);
     reportSnapshot(t(`Session exported as ${snapshotFilename()}.`,`Oturum ${snapshotFilename()} olarak dÄ±ÅŸa aktarÄ±ldÄ±.`),'success');
   }catch(error){reportSnapshot(t('Export failed: ','DÄ±ÅŸa aktarma baÅŸarÄ±sÄ±z: ')+(error instanceof Error?error.message:String(error)),'error');}
 };
 const importInput=q<HTMLInputElement>('#snapshot-import');
 importInput.onchange=async()=>{
   const file=importInput.files?.[0];importInput.value='';
   if(!file)return;
   try{
     if(file.size>SNAPSHOT_MAX_BYTES)throw new Error(t('The snapshot file is too large (maximum 200 KB).','AnlÄ±k gÃ¶rÃ¼ntÃ¼ dosyasÄ± Ã§ok bÃ¼yÃ¼k (en fazla 200 KB).'));
     const snapshot=parseSnapshot(await file.text());
     if(pdfLoad)await pdfLoad.catch(()=>false);
     const reconciled=snapshot.marks.map(p=>{
       const match=handoutElements().find(el=>Number(el.dataset.page)===p.page&&(el.textContent??'').trim()===p.text.trim());
       return match?{...p,id:match.dataset.passage!}:p;
     });
     marks.restore(reconciled);renderMarks();
     deck.setMine(snapshot.cards);
     await applyGraphSnapshot(snapshot.graph).catch(()=>false);
     const a11y=getA11y();
     if(snapshot.preferences.uiLang!==getUiLang())setUiLang(snapshot.preferences.uiLang);
     a11y?.autoRead.set(snapshot.preferences.autoRead);
     if(snapshot.preferences.voice&&a11y?.tts.getVoices().some(v=>v.name===snapshot.preferences.voice))a11y.tts.selectVoice(snapshot.preferences.voice);
     window.dispatchEvent(new CustomEvent('signsense:a11y-change'));
     setTab(snapshot.reading.tab);
     if(snapshot.reading.tab==='PDF'){
       const target=(snapshot.reading.passageId&&handoutElements().some(el=>el.dataset.passage===snapshot.reading.passageId)?snapshot.reading.passageId:undefined)
         ??handoutElements().find(el=>Number(el.dataset.page)===snapshot.reading.page)?.dataset.passage;
       if(target)reader.go(target);
     }
     reportSnapshot(t('Session imported.','Oturum iÃ§e aktarÄ±ldÄ±.'),'success');
   }catch(error){reportSnapshot(t('Import failed: ','Ä°Ã§e aktarma baÅŸarÄ±sÄ±z: ')+(error instanceof Error?error.message:String(error)),'error');}
 };
 // pdf-transcript-open handler removed - button not in DOM
 const paste=q<HTMLDialogElement>('#paste-dialog'),confirmation=q<HTMLDialogElement>('#replace-dialog');
 let pending:File|string|undefined;
 function requestReplacement(file:File|string){if(marks.list().length||deck.hasMine()){pending=file;q('#replace-dialog p').textContent=t('Replace this document? Saved passages and your cards from this source will be cleared after a successful replacement.','Bu belge deÄŸiÅŸtirilsin mi? BaÅŸarÄ±lÄ± bir deÄŸiÅŸtirmeden sonra iÅŸaretli pasajlar ve bu kaynaktan oluÅŸturduÄŸunuz kartlar temizlenir.');confirmation.showModal();}else void reader.replace(file);}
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
   if (section === 'Lecture') q('#hint').textContent = t('Local video','Yerel video');
 };
 q<HTMLInputElement>('#pdf-file').onchange=e=>{const input=e.target as HTMLInputElement,f=input.files?.[0];input.value='';if(f)requestReplacement(f);};
 const dropZone=q('.workspace');
 const hasFiles=(e:DragEvent)=>Array.from(e.dataTransfer?.types??[]).includes('Files');
 dropZone.addEventListener('dragover',e=>{if(!hasFiles(e))return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';dropZone.dataset.dropping='true';});
 dropZone.addEventListener('dragleave',e=>{if(e.target===dropZone||!dropZone.contains(e.relatedTarget as Node|null))delete dropZone.dataset.dropping;});
 dropZone.addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();delete dropZone.dataset.dropping;const f=e.dataTransfer?.files?.[0];if(!f)return;if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))requestReplacement(f);else reportReplacement(t('Drop a PDF file to open it.','AÃ§mak iÃ§in bir PDF dosyasÄ± bÄ±rakÄ±n.'),'error');});
 window.addEventListener('pagehide',event=>{releasePdf();if(event.persisted){video.pause();return;}if(pdfUrl)URL.revokeObjectURL(pdfUrl);if(videoUrl)URL.revokeObjectURL(videoUrl);},options.signal?{signal:options.signal}:undefined);
 window.addEventListener('pageshow',event=>{if(event.persisted)void openPdf(pdfUrl??'./demo/notes.pdf');},options.signal?{signal:options.signal}:undefined);
 resets.set(root,async()=>{setTab('PDF');deck.reset();q('#reader').scrollTop=0;if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=undefined;q<HTMLInputElement>('#pdf-file').value='';const pdfReady=openPdf('./demo/notes.pdf');video.pause();video.poster=originalPoster;video.append(track);caption.textContent=originalCaption;if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=undefined;q<HTMLInputElement>('#video-file').value='';video.src='./demo/lesson.mp4';video.load();video.currentTime=0;return await pdfReady;});
 let saveTimeout:number|undefined;
const scheduleSavePosition=()=>{
  if(!isResumeEnabled())return;
  if(saveTimeout!==undefined)clearTimeout(saveTimeout);
  saveTimeout=window.setTimeout(()=>{
    const cur=reader.current();if(!cur)return;
    const all=handoutElements();
    const pageEls=all.filter(e=>Number(e.dataset.page)===cur.page);
    const lineIndex=pageEls.findIndex(e=>e.dataset.passage===cur.id);
    savePosition(currentFileKey,cur.page,lineIndex<0?0:lineIndex);
    saveTimeout=undefined;
  },2000);
};
let currentFileKey='';
  let pendingResume:{fileKey:string;pos:ReadingPosition}|undefined;
const showResumeDialog=(fileKey:string,pos:ReadingPosition)=>{
  currentFileKey=fileKey;
  const desc=q('#resume-desc');const preview=q('#resume-preview');
  desc.textContent=t('Return to page {page}?','{page}. sayfaya dÃ¯Â¿Â½nÃ¯Â¿Â½lÃ¯Â¿Â½sÃ¯Â¿Â½n mÃ¯Â¿Â½?').replace('{page}',String(pos.page));
  const all=handoutElements();const pageEls=all.filter(e=>Number(e.dataset.page)===pos.page);const cur=pageEls[pos.lineIndex];
  preview.textContent=cur?(cur.textContent??'').slice(0,80):t('Saved passage','Kaydedilen pasaj');
  const dlg=q<HTMLDialogElement>('#resume-dialog');
  dlg.showModal();
};
const localizeUi=()=>{localizeStatic();localizeOcrError();setTab(section);renderMarks();updateFindCount();};
 // Resume dialog wiring
const resumeDlg=q<HTMLDialogElement>('#resume-dialog');
q('#resume-resume').onclick=()=>{
  const dlg=resumeDlg;const pos2=getPosition(currentFileKey);if(pos2){const all2=handoutElements();const pageEls2=all2.filter(e=>Number(e.dataset.page)===pos2.page);const target2=pageEls2[pos2.lineIndex];if(target2)reader.go(target2.dataset.passage!);}
  dlg.close();
};
q('#resume-restart').onclick=()=>{
  reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);
  resumeDlg.close();
};
q('#resume-forget').onclick=()=>{
  if(currentFileKey){forgetPosition(currentFileKey);currentFileKey='';}
  reader.go(host.querySelector<HTMLElement>('[data-passage]')!.dataset.passage!);
  resumeDlg.close();
};
resumeDlg.addEventListener('close',()=>{currentFileKey='';});

// Accessibility resume checkbox wiring
const accessResume=root.querySelector<HTMLInputElement>('#access-resume');
if(accessResume){accessResume.checked=isResumeEnabled();accessResume.onchange=()=>{setResumeEnabled(accessResume.checked);};}

onUiLangChange(localizeUi);
 if(!options.preview)pdfLoad=openPdf('./demo/notes.pdf');
 return dispatch;
}

