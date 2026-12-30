import {mountReadingFace} from './readingFace';
import type {Command} from './study';
import {t,onUiLangChange} from './ui/strings';
import './desk.css';

const paths = {
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 graph:'M3 3v18h18M5 15c5 0 4-9 8-9s3 9 8 9',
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
 cc:'M2 5h20v14H2zM10 10a3 3 0 1 0 0 4M18 10a3 3 0 1 0 0 4',
 lines:'M4 5h16M4 10h16M4 15h16M4 20h10',
 rewind:'M4 4v6h6M4 10a9 9 0 1 1 1 8',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5'
};
function icon(key:keyof typeof paths){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('desk-icon');
 svg.innerHTML='<path d="'+paths[key]+'"/>';return svg;
}

export function mountDesk(app:HTMLElement,dispatch:(command:Command)=>void){
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>app.querySelector<T>(s)!;
 const bar=q('.topbar'), graph=q<HTMLButtonElement>('#graph-mode-toggle');
 const access=q<HTMLButtonElement>('.topbar > button:not(#graph-mode-toggle)');
 const welcome=q('.welcome'), work=q('.workspace'), hand=q<HTMLDetailsElement>('#assist-details');
 q('.brand-mark').innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 14v4m6-10v16m6-21v26m6-20v14m6-9v4" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
 q('.session-meta').replaceChildren(icon('shield'),'On device');
 access.prepend(icon('settings'));
 const nav=document.createElement('nav');nav.className='desk-nav';
 const study=document.createElement('button');study.type='button';study.append(icon('book'),t('Study desk','Çalışma masası'));
 graph.prepend(icon('graph'));
 nav.append(study,graph);q('.brand').after(nav);bar.after(q('#mode-status'));
 const localizeDesk=()=>{nav.setAttribute('aria-label',t('Study modes','Çalışma modları'));study.textContent=t('Study desk','Çalışma masası');};localizeDesk();onUiLangChange(localizeDesk);
 welcome.innerHTML='<div class="desk-copy"><h1>Study desk</h1><p>Read, review cards or watch a lecture.</p></div><div class="desk-tools"><details id="motion"><summary>Face &amp; eye control</summary><div id="motion-body"></div></details></div>';
 const motionSummary=q<HTMLElement>('#motion summary');
 const localizeWelcome=()=>{
  welcome.querySelector('h1')!.textContent=t('Study desk','Çalışma masası');
  motionSummary.innerHTML='';
  motionSummary.prepend(icon('eye'));
  motionSummary.append(' '+t('Face & eye control','Yüz ve göz kontrolü'));
 };localizeWelcome();onUiLangChange(localizeWelcome);
 const handSummary=hand.querySelector('summary')!;
 const localizeHand=()=>{handSummary.replaceChildren(icon('hand'),' '+t('Hand controls','El kontrolleri'));};localizeHand();onUiLangChange(localizeHand);
 q('.desk-tools').append(hand,q('.switch-panel'));
 q('#switch-start').prepend(icon('toggle'));
 const motion=q<HTMLDetailsElement>('#motion');
 const face=mountReadingFace(q('#motion-body'),direction=>{
   if(app.dataset.mode!=='READING_MODE'||app.dataset.collecting==='true'||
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
  },scrollDir=>{
    if(app.dataset.mode!=='READING_MODE'||app.dataset.collecting==='true'||
       app.querySelector('dialog[open]')||document.hidden||app.dataset.tab==='Lecture')return;
    const reader=q('#reader');
    if(!reader.hidden){
      if(q<HTMLSelectElement>('#motion-step').value==='page' && reader.querySelectorAll('.pdf-page').length>1){
        const current=reader.querySelector<HTMLElement>('[aria-current=true]');
        const page=Number(current?.dataset.page)+(scrollDir==='down'?1:-1);
        const target=reader.querySelector<HTMLElement>('[data-passage][data-page="'+page+'"]');
        if(!target)return;
        target.click();
        const canvas=reader.querySelector<HTMLElement>('.pdf-page[data-page="'+page+'"]');
        if(canvas&&canvas.clientHeight)
          reader.scrollTop+=canvas.getBoundingClientRect().top-reader.getBoundingClientRect().top-10;
        return;
      }
      const step=reader.clientHeight*0.25;
      reader.scrollTop+=scrollDir==='down'?step:-step;
    }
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
 const files=document.createElement('section');
 files.className='lecture-files';
 files.innerHTML='<h2 class="eyebrow">Lecture files</h2>';
 const movie=q('#lecture .upload'), captions=q('#caption-file').parentElement!;
 movie.prepend(icon('upload'));
 captions.classList.add('upload');
 captions.prepend(icon('cc'));
 files.append(movie,captions);
 const captionsLabel=captions;
 const localizeCaptions=()=>{
   for(const child of Array.from(captionsLabel.childNodes)){
     if(child.nodeType===Node.TEXT_NODE){
       const txt=(child.textContent||'').trim();
       if(txt==='Caption file'){child.textContent=t('Caption file','Altyazı dosyası')+' ';break;}
     }
   }
 };
 localizeCaptions();onUiLangChange(localizeCaptions);
 q('.sidebar-section').after(files);
 q('#captions').prepend(icon('cc'));
 q('#transcript-toggle').prepend(icon('lines'));
 q('#back-ten').prepend(icon('rewind'));
 q('.actions').prepend(q('#lecture .caption'));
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
 // The graph panel is loaded on demand, so arrange its layout once it mounts.
 const decorateGraph=()=>{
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
 graphMain.append(q('#graph-loading'),q('#graph-expression'),q('#graph-value'),q('#graph-summary'),q('#overview'),q('#graph-canvas'),
   q('.graph-slider-label'),q('.graph-nav'),q('#graph-points'),q('#graph-points-empty'),q('#graph-spoken-summary'));
 graphOptions.append(q('#graph-curve').parentElement!,q('.graph-audio'),q('.graph-head'));
 const graphRight=document.createElement('div');
 graphRight.className='plot-right';
 graphRight.append(q('.graph-head'));
 const session=document.createElement('section');
 session.className='graph-session';
 session.innerHTML='<h3>'+t('Session','Oturum')+'</h3><p>Processing <strong>'+t('On device','Bu cihazda')+'</strong></p><p>Position <strong id="position-source">'+t('Manual','Elle')+'</strong></p>';
 const headStop=graphRight.querySelector<HTMLButtonElement>('#graph-head-disable')!;
 new MutationObserver(()=>{q('#position-source').textContent=headStop.disabled?'Manual':'Head control'}).observe(headStop,{attributes:true,attributeFilter:['disabled']});
 graphRight.append(session);
 const localizeSession=()=>{
   session.querySelector('h3')!.textContent=t('Session','Oturum');
   session.querySelector('#position-source')!.textContent=headStop.disabled?t('Manual','Elle'):t('Head control','Baş kontrolü');
 };
 localizeSession();onUiLangChange(localizeSession);
 q('#graph-panel').append(graphRight);
 };
 if(app.querySelector('#graph-title'))decorateGraph();
 else app.addEventListener('graph-mounted',decorateGraph,{once:true});
 q('#motion-body').insertAdjacentHTML('afterbegin','<div class="motion-heading"><strong>Nose, face &amp; eye navigation</strong><span>Video stays on this device</span></div>');
 q('.camera-icon').replaceChildren(icon('hand'));
 const motionHeading=q('.motion-heading');
 const badge=document.createElement('span');
 motionHeading.append(badge);
 const calibrate=q<HTMLButtonElement>('#motion-calibrate');
 const motionStart=q<HTMLButtonElement>('#motion-start');
 function showMotionState(){
   const running=motionStart.textContent==='Stop';
   badge.textContent=running?(calibrate.disabled?'Tracking starting':'Tracking on'):'Camera off';
   badge.className='tracking-badge';
   badge.dataset.running=String(running);
   motionStart.dataset.running=String(running);
 }
 const tracking=new MutationObserver(showMotionState);
 tracking.observe(motionStart,{childList:true});
 tracking.observe(calibrate,{attributes:true,attributeFilter:['disabled']});
 showMotionState();
 const sync=()=>{
   const inGraph=app.dataset.mode==='GRAPH_MODE';
   app.dataset.desk=inGraph?'graph':'study';
   study.setAttribute('aria-pressed',String(!inGraph));
   q<HTMLAnchorElement>('.skip-link').href=inGraph?'#graph-title':'#study-workspace';
   if(inGraph){face.stop();stopHand();motion.open=false;hand.open=false}
   const controls=q('.switch-panel');
   const destination=inGraph?q('#graph-panel'):q('.desk-tools');
   if(controls.parentElement!==destination){
     if(inGraph)destination.prepend(controls);
     else destination.append(controls);
   }
 };
 study.onclick=()=>{if(app.dataset.mode==='GRAPH_MODE')graph.click();else work.focus({preventScroll:true})};
 new MutationObserver(sync).observe(app,{attributes:true,attributeFilter:['data-mode']});
 sync();
}
