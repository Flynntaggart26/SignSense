import type {mountSoundController} from './controller';
import './studyStrip.css';

export function mountStudyStrip(root:HTMLElement,controller:ReturnType<typeof mountSoundController>,enter:()=>void,settings:()=>void){
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
  const {session}=controller;
  const pin=document.createElement('button');
  pin.type='button';
  pin.id='study-with-alerts';
  pin.textContent='Study with alerts';
  pin.disabled=true;
  q('#sound-start').after(pin);

  const strip=document.createElement('section');
  strip.hidden=true;
  strip.id='study-strip';
  strip.setAttribute('aria-label','Study sound alerts');
  strip.innerHTML=`<div class="strip-tools">
    <div><strong>Listening</strong><small>Experimental · May miss sounds</small></div>
    <button id="strip-settings" type="button">Alert settings</button>
    <button id="strip-stop" type="button">Stop listening</button>
  </div>`;
  // The workspace clips its contents. Keep the strip in the document scroll container.
  q('.shell').prepend(strip);
  const size=new ResizeObserver(()=>{
    document.documentElement.style.setProperty('--strip-height',strip.offsetHeight+'px');
  });
  size.observe(strip);
  // Preserve the original alert queue, live region and dismiss button listeners.
  const elements=['#sound-alert','#sound-repeat'].map(selector=>{
    const node=q(selector);
    const anchor=document.createComment(selector);
    node.before(anchor);
    return {node,anchor};
  });
  function restore(){
    if(strip.hidden)return;
    for(const {node,anchor} of elements)anchor.after(node);
    strip.hidden=true;
    session.unpin();
  }
  pin.onclick=()=>{
    if(!session.pin())return;
    for(const {node} of elements)strip.append(node);
    strip.hidden=false;
    enter();
    q('#strip-stop').focus();
  };
  q('#strip-stop').onclick=()=>{
    controller.stop();
    q('.workspace').focus({preventScroll:true});
  };
  q('#strip-settings').onclick=settings;
  q('#sound-open').addEventListener('click',restore,true);
  window.addEventListener('sound-capture-state',()=>{
    pin.disabled=!session.listening();
    if(!strip.hidden&&!session.pinned()){
      const focused=strip.contains(document.activeElement);
      restore();
      q('#study-status').textContent=q('#sound-state').textContent;
      if(focused)q('.workspace').focus({preventScroll:true});
    }
  });

  // Run before competing controls check the microphone state, even on keyboard clicks.
  const competitors=['#graph-mode-toggle','#workspace-lecture','#demo-start','#camera-start',
    '#motion-start','#graph-head-enable','#voice-play','#switch-start','#switch-resume','#collect-open'];
  root.addEventListener('click',event=>{
    if(event.target instanceof Element && event.target.closest(competitors.join(',')))controller.stop();
  },true);
  root.addEventListener('graph-toggle',controller.stop,true);
  window.addEventListener('pagehide',controller.stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)controller.stop()});
}
