import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask, TextItem } from 'pdfjs-dist/types/src/display/api';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export type Command = 'next'|'back'|'flip'|'mark';
const cards=[['What is the capital of Türkiye?','Ankara'],['Which city spans two continents?','Istanbul'],['Which sea lies north of Türkiye?','Black Sea']];
const resets=new WeakMap<HTMLElement,()=>Promise<boolean>>();
export function resetStudy(root:HTMLElement):Promise<boolean>{return resets.get(root)?.()??Promise.resolve(false);}
export function mountStudy(root:HTMLElement):(command:Command)=>void {
 root.dataset.markable='true';
 root.innerHTML=`<main class="shell"><header><div><p class="eyebrow">SIGNSENSE · PRIVATE STUDY</p><h1>Study at your pace.</h1><p class="sub">Your files stay on this device. Start with the handout, cards, or lecture.</p></div><span class="privacy">● Local only</span></header><nav aria-label="Study workspaces"><button class="tab active" data-tab="PDF" aria-current="page">PDF</button><button class="tab" data-tab="Cards">Cards</button><button class="tab" data-tab="Lecture">Lecture</button></nav><section class="workspace"><div class="toolbar"><div><strong id="mode">PDF reader</strong><span id="hint">Select a line to focus it</span></div><label class="upload">Open PDF<input type="file" accept=".pdf" id="pdf-file"></label></div><section id="reader" aria-label="PDF reader"><article class="paper"><p class="eyebrow">FIELD NOTES · 01</p><h2>Türkiye: a geography of connection</h2><p class="lede">A two page introduction to the places and landscapes that shape Türkiye.</p><div class="text-lines"><p tabindex="0">Türkiye connects southeastern Europe and western Asia across a varied landscape.</p><p tabindex="0">Its capital, Ankara, sits in the central Anatolian plateau.</p><p tabindex="0">Istanbul links the Bosporus and the two continents with a long history of trade.</p></div></article></section><section id="cards" hidden><div class="flashcard"><span id="card-count">CARD 1 OF 3</span><h2 id="card-text">What is the capital of Türkiye?</h2><p>Use Flip to reveal the answer.</p></div></section><section id="lecture" hidden><div class="video-wrap"><video class="lesson" controls playsinline preload="metadata" poster="./demo/cover.svg"><source src="./demo/lesson.mp4" type="video/mp4"><track kind="captions" src="./demo/lesson.vtt" srclang="en" label="English" default></video></div><p class="caption">A short original introduction to Türkiye’s geography.</p><label class="upload">Open video<input type="file" accept="video/*" id="video-file"></label><p id="play-error" role="status"></p></section><div class="actions"><button id="back">← Back <kbd>↑</kbd></button><button id="mark" aria-label="Highlight">Highlight <kbd>H</kbd></button><button id="flip">Flip <kbd>F</kbd></button><button id="next">Next <kbd>↓</kbd></button></div></section></main>`;
 let section='PDF',card=0,face=false,pdfUrl:string|undefined,videoUrl:string|undefined;
 const q=<T extends HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const setTab=(tab:string)=>{section=tab;root.querySelectorAll('.tab').forEach(b=>{const active=(b as HTMLElement).dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});q('#reader').hidden=tab!=='PDF';q('#cards').hidden=tab!=='Cards';q('#lecture').hidden=tab!=='Lecture';q('#mode').textContent=tab==='PDF'?'PDF reader':tab==='Cards'?'Flashcards':'Lecture';q('#hint').textContent=tab==='PDF'?'Select a line to focus it':tab==='Cards'?'Three geography questions':videoUrl?'Local video':'Captioned local video';q('#flip').hidden=tab==='PDF';};
 root.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>setTab((b as HTMLElement).dataset.tab!)));

 const host = q('#reader');
 type Step = {element: HTMLElement, scan: boolean};
 const steps: Step[] = [];
 let current = 0;
 let task: PDFDocumentLoadingTask | undefined;
 let observer: IntersectionObserver | undefined;
 const renders = new Map<HTMLCanvasElement, RenderTask>();
 const setMarkable = (enabled: boolean) => {
   root.dataset.markable = String(enabled);
   q<HTMLButtonElement>('#mark').disabled = !enabled || root.dataset.collecting === 'true';
 };
 const focusStep = (index: number) => {
   const step = steps[index];
   if (!step) return;
   steps[current]?.element.classList.remove('focused');
   current = index;
   step.element.classList.add('focused');
   setMarkable(!step.scan);
   if (step.scan) host.scrollTop = step.element.offsetTop;
   else step.element.scrollIntoView({block:'nearest'});
 };
 const releasePdf = () => {
   observer?.disconnect();
   observer = undefined;
   for (const render of renders.values()) render.cancel();
   renders.clear();
   // The loading task owns the document transport and PDF worker.
   const previous = task;
   task = undefined;
   if (previous) void previous.destroy().catch(() => {});
   steps.length = 0;
   current = 0;
   setMarkable(false);
   host.replaceChildren();
 };
 const drawDoc = async (doc: PDFDocumentProxy, owner: PDFDocumentLoadingTask) => {
   // Keep the two-page demo synchronous with replay readiness. For longer
   // documents, retain canvas pixels only near the scrolling viewport.
   const pages = new Map<HTMLCanvasElement, () => Promise<void>>();
   const fail = () => {
     if (owner !== task) return;
     releasePdf();
     host.textContent = 'This PDF could not be opened. Choose another file.';
   };
   if (doc.numPages > 2) {
     observer = new IntersectionObserver(entries => {
       if (task !== owner) return;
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
   for (let n = 1; n <= doc.numPages; n++) {
     const page = await doc.getPage(n);
     if (task !== owner) return false;
     const viewport = page.getViewport({scale:1.15});
     const canvas = document.createElement('canvas');
     canvas.className = 'pdf-page';
     canvas.dataset.page = String(n);
     canvas.style.width = viewport.width + 'px';
     canvas.style.height = viewport.height + 'px';
     canvas.width = canvas.height = 0;
     const paint = async () => {
       if (task !== owner || canvas.dataset.rendered || renders.has(canvas)) return;
       canvas.width = viewport.width;
       canvas.height = viewport.height;
       const render = page.render({canvasContext:canvas.getContext('2d')!, viewport});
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
     if (task !== owner) return false;
     if (!observer || n === 1) await paint();
     if (task !== owner) return false;
     host.append(canvas);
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
     if (!grouped.size) {
       const label = document.createElement('p');
       label.textContent = 'Image-only page';
       label.className = 'scan-label';
       host.append(label);
       const index = steps.push({element:canvas, scan:true}) - 1;
       canvas.tabIndex = 0;
       canvas.setAttribute('aria-label', 'Image-only page ' + n);
       canvas.onfocus = canvas.onclick = () => focusStep(index);
     } else {
       const layer = document.createElement('div');
       layer.className = 'text-lines';
       for (const [,parts] of [...grouped.entries()].sort((a,b) => b[0]-a[0])) {
         const p = document.createElement('p');
         p.textContent = parts.join(' ');
         p.tabIndex = 0;
         p.dataset.page = String(n);
         const index = steps.push({element:p, scan:false}) - 1;
         p.dataset.line = String(index);
         p.onfocus = p.onclick = () => focusStep(index);
         layer.append(p);
       }
       host.append(layer);
     }
     if (n === 1) focusStep(0);
   }
   return true;
 };
 const openPdf = async (url: string): Promise<boolean> => {
   releasePdf();
   let owner: PDFDocumentLoadingTask | undefined;
   try {
     task = owner = pdfjs.getDocument(url);
     const doc = await owner.promise;
     if (task !== owner) return false;
     return await drawDoc(doc, owner);
   } catch {
     if (task === owner) {
       releasePdf();
       host.textContent = 'This PDF could not be opened. Choose another file.';
     }
     return false;
   }
 };
 const dispatch = (command: Command) => {
   if (root.dataset.collecting === 'true') return;
   if (section === 'PDF') {
     const step = steps[current];
     if (!step) return;
     if (command === 'next' || command === 'back') {
       const delta = command === 'next' ? 1 : -1;
       if (steps[current + delta]) focusStep(current + delta);
       else if (step.scan) host.scrollBy({top:delta * host.clientHeight * .8, behavior:'smooth'});
     }
     if (command === 'mark' && !step.scan) {
       const el = step.element;
       const content = el.textContent || '';
       if (el.querySelector('mark')) el.replaceChildren(document.createTextNode(content));
       else {
         const mark = document.createElement('mark');
         mark.textContent = content;
         el.replaceChildren(mark);
       }
     }
   }else if(section==='Cards'){if(command==='next'){card=Math.min(2,card+1);face=false;}if(command==='back'){card=Math.max(0,card-1);face=false;}if(command==='flip')face=!face;q('#card-text').textContent=cards[card][face?1:0];q('#card-count').textContent=`CARD ${card+1} OF 3`;}else if(section==='Lecture'&&command==='flip'){const v=q<HTMLVideoElement>('video.lesson');if(v.paused)v.play().catch(()=>q('#play-error').textContent='Playback was blocked. Press Play on the video to retry.');else v.pause();}};
 q('#back').onclick=()=>dispatch('back');q('#next').onclick=()=>dispatch('next');q('#flip').onclick=()=>dispatch('flip');q('#mark').onclick=()=>dispatch('mark');
 document.addEventListener('keydown',e=>{const el=e.target as HTMLElement;if(root.dataset.collecting==='true'||/INPUT|TEXTAREA|SELECT/.test(el.tagName)||el.isContentEditable)return;const map:Record<string,Command>={ArrowDown:'next',ArrowUp:'back',f:'flip',h:'mark',F:'flip',H:'mark'};const c=map[e.key];if(c){e.preventDefault();dispatch(c);}});

 const video = q<HTMLVideoElement>('video.lesson');
 const track = q<HTMLTrackElement>('video.lesson track');
 const caption = q('.caption');
 const originalCaption = caption.textContent;
 const originalPoster = video.poster;
 q<HTMLInputElement>('#video-file').onchange = e => {
   const f = (e.target as HTMLInputElement).files?.[0];
   if (!f) return;
   if (videoUrl) URL.revokeObjectURL(videoUrl);
   videoUrl = URL.createObjectURL(f);
   track.remove();
   video.removeAttribute('poster');
   video.src = videoUrl;
   caption.textContent = f.name;
   if (section === 'Lecture') q('#hint').textContent = 'Local video';
 };
 q<HTMLInputElement>('#pdf-file').onchange=e=>{const f=(e.target as HTMLInputElement).files?.[0];if(f){if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=URL.createObjectURL(f);void openPdf(pdfUrl);}};
 window.addEventListener('pagehide',event=>{releasePdf();if(event.persisted){video.pause();return;}if(pdfUrl)URL.revokeObjectURL(pdfUrl);if(videoUrl)URL.revokeObjectURL(videoUrl);});
 window.addEventListener('pageshow',event=>{if(event.persisted)void openPdf(pdfUrl??'./demo/notes.pdf');});
 resets.set(root,async()=>{setTab('PDF');card=0;face=false;q('#card-text').textContent=cards[0][0];q('#card-count').textContent='CARD 1 OF 3';q('#reader').scrollTop=0;if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=undefined;q<HTMLInputElement>('#pdf-file').value='';const pdfReady=openPdf('./demo/notes.pdf');video.pause();video.poster=originalPoster;video.append(track);caption.textContent=originalCaption;if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=undefined;q<HTMLInputElement>('#video-file').value='';video.src='./demo/lesson.mp4';video.load();video.currentTime=0;return await pdfReady;});
 void openPdf('./demo/notes.pdf');
 return dispatch;
}
