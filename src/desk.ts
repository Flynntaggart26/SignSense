import {mountStudyStrip} from './sound/studyStrip';
import type {mountSoundController} from './sound/controller';
import {mountReadingFace} from './readingFace';
import type {Command} from './study';
import './desk.css';

const paths = {
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 graph:'M3 3v18h18M5 15c5 0 4-9 8-9s3 9 8 9',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0M12 2v1',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hand:'M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 4l-3-6q0-3 3-1l1 1',
 toggle:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 PDF:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
 Cards:'M6 6h15v14H6zM3 16V3h14',
 Lecture:'M3 5h18v14H3zM10 9l5 3-5 3z',
 saved:'M6 3h12v18l-6-4-6 4z', paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6M9 16h4',
 undo:'M4 11h10a6 6 0 0 1 6 6v2M9 6l-5 5 5 5',
 upload:'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5'
};
function icon(key:keyof typeof paths){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('desk-icon');
 svg.innerHTML='<path d="'+paths[key]+'"/>';return svg;
}

export function mountDesk(app:HTMLElement,dispatch:(command:Command)=>void,controller:ReturnType<typeof mountSoundController>){
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>app.querySelector<T>(s)!;
 const bar=q('.topbar'), graph=q<HTMLButtonElement>('#graph-mode-toggle'), sound=q<HTMLButtonElement>('#sound-open');
 const alerts=q('.sound-panel'), access=q<HTMLButtonElement>('.topbar > button:not(#graph-mode-toggle)');
 const welcome=q('.welcome'), work=q('.workspace'), hand=q<HTMLDetailsElement>('#assist-details');
 q('.brand-mark').innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 14v4m6-10v16m6-21v26m6-20v14m6-9v4" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
 q('.session-meta').replaceChildren(icon('shield'),'On device');
 access.prepend(icon('settings'));
 const nav=document.createElement('nav');nav.className='desk-nav';nav.setAttribute('aria-label','Study modes');
 const study=document.createElement('button');study.type='button';study.append(icon('book'),'Study desk');
 graph.prepend(icon('graph'));sound.replaceChildren(icon('bell'),'Sound alerts');
 nav.append(study,graph,sound);q('.brand').after(nav);bar.after(q('#mode-status'));
 welcome.innerHTML='<div class="desk-copy"><h1>Study desk</h1><p>Read, review cards or watch a lecture.</p></div><div class="desk-tools"><details id="motion"><summary>Head &amp; eye control</summary><div id="motion-body"></div></details></div>';
 q('#motion summary').prepend(icon('eye'));
 hand.querySelector('summary')!.replaceChildren(icon('hand'),'Hand controls');
 q('.desk-tools').append(hand,q('.switch-panel'));
 q('#switch-start').prepend(icon('toggle'));
 const motion=q<HTMLDetailsElement>('#motion');
 const face=mountReadingFace(q('#motion-body'),direction=>{
   if(app.dataset.mode!=='READING_MODE'||!alerts.hidden||app.dataset.collecting==='true'||
      app.querySelector('dialog[open]')||document.hidden||app.dataset.tab==='Lecture')return;
   const reader=q('#reader');
   if(!reader.hidden && q<HTMLSelectElement>('#motion-step').value==='page' &&
      reader.querySelectorAll('.pdf-page').length>1){
     const current=reader.querySelector<HTMLElement>('[aria-current=true]');
     const page=Number(current?.dataset.page)+(direction==='next'?1:-1);
     const target=reader.querySelector<HTMLElement>('[data-passage][data-page="'+page+'"]');
     if(!target)return;
     target.click();
     const canvas=reader.querySelector<HTMLElement>('.pdf-page[data-page="'+page+'"]');
     if(canvas && canvas.clientHeight)
       reader.scrollTop+=canvas.getBoundingClientRect().top-reader.getBoundingClientRect().top-10;
     return;
   }
   dispatch(direction);
 });
 const stopHand=()=>{const stop=q<HTMLButtonElement>('#camera-stop');if(!stop.hidden)stop.click()};
 hand.ontoggle=()=>{if(hand.open){motion.open=false;face.stop()}else if(app.dataset.collecting!=='true')stopHand()};
 motion.ontoggle=()=>{if(motion.open){hand.open=false;stopHand()}else face.stop()};
 app.addEventListener('switch-start',face.stop);
 for(const selector of ['#demo-start','#camera-start','[data-tab="Lecture"]']){
   q(selector).addEventListener('click',()=>face.stop(),true);
 }
 q('#motion-body').addEventListener('click',()=>{if(motion.open)stopHand()},true);
 for(const key of ['PDF','Cards','Lecture'] as const)q('[data-tab="'+key+'"] .nav-icon').replaceChildren(icon(key));
 q('.sidebar-section .eyebrow').textContent='Study materials';
 q('.material-card .upload').prepend(icon('upload'));
 q('.material-card .eyebrow').remove();
 q('.material-stamp').innerHTML='<svg viewBox="0 0 240 100" preserveAspectRatio="xMidYMid slice"><rect width="240" height="100" fill="#c5ebe6"/><circle cx="168" cy="34" r="21" fill="#ffc26d"/><path fill="#82c9bd" d="M0 54 48 31 84 51 123 26 186 65 240 35V100H0"/><path fill="#419f93" d="M0 36 73 76 128 56 171 68 240 42V100H0"/><path fill="#18776f" d="M0 57Q60 55 125 88L240 60V100H0"/><path fill="#104f50" d="M0 79Q80 98 140 82T240 74V100H0"/><path stroke="#205a5a" fill="none" stroke-width="1.6" d="M59 22q5-2 9 3 4-6 9-6m9-6q4-1 6 2 3-4 6-4"/></svg>';
 const shortcuts=document.createElement('div');shortcuts.className='passage-links';
 shortcuts.innerHTML='<p class="eyebrow">Reading tools</p>';
 for(const [id,key] of [['saved-passages','saved'],['paste-text','paste'],['undo-highlight','undo']] as const){
   const button=q('#'+id);button.prepend(icon(key));shortcuts.append(button);
 }
 q('.sidebar-section').after(shortcuts);
 const note=q('.passage-tools > p');q('.sidebar-note').replaceChildren(note);
 q('.workspace-title .eyebrow').remove();
 // Keep the plot and its playback controls together even on small displays.
 const heading=document.createElement('div');
 heading.className='plot-heading';
 q('#graph-title').before(heading);
 heading.append(q('#graph-title'),q('.graph-switch-menus'));
 q('#graph-points-menu').addEventListener('click',()=>{
   if(app.dataset.switchActive!=='true')q('#graph-next').focus();
 });
 const graphMain=document.createElement('div'), graphOptions=document.createElement('div');
 graphMain.className='plot-area';graphOptions.className='plot-options';
 q('#graph-panel').append(graphMain,graphOptions);
 graphMain.append(q('#graph-expression'),q('#graph-value'),q('#graph-summary'),q('#overview'),q('#graph-canvas'),
   q('.graph-slider-label'),q('.graph-nav'),q('#graph-points'));
 graphOptions.append(q('#graph-curve').parentElement!,q('.graph-audio'),q('.graph-head'));
 const alertOptions=document.createElement('div');
 alertOptions.className='alert-options';
 alertOptions.innerHTML='<h3>Alert preferences</h3>';
 const body=q('#sound-panel-body');
 body.after(alertOptions);
 alertOptions.append(q('.sound-haptic'),q('#sound-pause-lecture').parentElement!,q('#profile-status'),
   q('#profile-forget'),q('#offline-prepare'),q('#offline-status'),q('.sound-note'));
 q('.sound-panel-head').after(q('#sound-alert'),q('#sound-repeat'));
 q('.sound-panel-head').append(q('#sound-stop'));
 q('#sound-toggle').addEventListener('click',()=>{alertOptions.hidden=body.hidden});
 const sync=()=>{
   const inGraph=app.dataset.mode==='GRAPH_MODE',inSound=!alerts.hidden && !inGraph;
   app.dataset.desk=inGraph?'graph':inSound?'sound':'study';
   study.setAttribute('aria-pressed',String(!inGraph&&!inSound));
   sound.setAttribute('aria-pressed',String(inSound));
   q<HTMLAnchorElement>('.skip-link').href=inGraph?'#graph-title':inSound?'#sound-try':'#study-workspace';
   if(inGraph||inSound){face.stop();stopHand();motion.open=false;hand.open=false}
   const controls=q('.switch-panel');
   const destination=inGraph?q('#graph-panel'):inSound?work:q('.desk-tools');
   if(controls.parentElement!==destination){
     if(inGraph||inSound)destination.prepend(controls);
     else destination.append(controls);
   }
 };
 const closeAlerts=()=>{
   if(alerts.hidden)return;
   if(!q('#sound-teach').hidden)q('#teach-cancel').click();
   const stop=q<HTMLButtonElement>('#sound-stop');if(!stop.disabled)stop.click();
   alerts.hidden=true;sync();
 };
 study.onclick=()=>{closeAlerts();if(app.dataset.mode==='GRAPH_MODE')graph.click();else work.focus({preventScroll:true})};
 const open=sound.onclick!;
 sound.onclick=e=>{
   if(app.dataset.collecting==='true'||app.querySelector('#tour-stop:not([hidden]),dialog[open]'))return;
   if(app.dataset.mode==='GRAPH_MODE')graph.click();
   if(app.dataset.mode==='GRAPH_MODE')return;
   if(alerts.hidden){
     q<HTMLVideoElement>('video.lesson').pause();
     open.call(sound,e);sound.hidden=false;alertOptions.hidden=false;
     window.scrollTo({top:0,behavior:'instant'});
   }
   sync();
 };
 graph.addEventListener('click',closeAlerts,true);
 app.addEventListener('graph-toggle',closeAlerts,true);
 q('#sound-toggle').addEventListener('click',()=>{
   if(alerts.hidden && !q('#sound-teach').hidden)q('#teach-cancel').click();
   sync();if(alerts.hidden)sound.focus();
 });
 mountStudyStrip(app,controller,()=>{
   if(app.dataset.tab==='Lecture')q('#workspace-pdf').click();
   alerts.hidden=true;
   sync();
 },()=>sound.click());
 new MutationObserver(sync).observe(app,{attributes:true,attributeFilter:['data-mode']});
 sync();
}
