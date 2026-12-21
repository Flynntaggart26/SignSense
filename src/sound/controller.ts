import {createStudySession} from './studySession';
import {listen,type Capture,type State} from './capture';
import type {Kind} from './events';
import type {SoundPanel} from './panel';
import {getActivePersonalProfile} from './teach';
import {catalog} from './catalog';

export function mountSoundController(root:HTMLElement,panel:SoundPanel){
 const session=createStudySession();
 let capture:Capture|undefined,training=false;
 const status=(s:State)=>{panel.state(s);window.dispatchEvent(new CustomEvent('sound-capture-state',{detail:{active:!!capture,training}}));const start=root.querySelector<HTMLButtonElement>('#sound-start'),stop=root.querySelector<HTMLButtonElement>('#sound-stop');if(start)start.disabled=!!capture||training||start.dataset.gateBlocked==='true';if(stop)stop.disabled=!capture;};
 const stop=()=>{const current=capture;if(!current)return;capture=undefined;session.end();current.stop();status('stopped');};
 const start=(kinds:Kind[])=>{
  if(capture||training)return;
  if(kinds.includes('alarm')){const state=root.querySelector<HTMLElement>('#sound-state');if(state)state.textContent='Alarm-like sounds are simulation-only pending separate evidence review.';return;}
  if(kinds.some(k=>!catalog[k].liveEligible)&&root.querySelector<HTMLInputElement>('#sound-dev-trial')?.checked!==true){const state=root.querySelector<HTMLElement>('#sound-state');if(state)state.textContent='Enable the development trial before live monitoring.';return;}
  const blocked=root.dataset.collecting==='true'||!!root.querySelector('#demo-stop:not([hidden])')||!!root.querySelector('#camera-stop:not([hidden])');
  if(blocked){const state=root.querySelector<HTMLElement>('#sound-state');if(state)state.textContent='Stop the camera, demo, or collection before listening.';return;}
  const id=session.begin();
  const next=listen(kinds,hit=>{
    if(!session.accepts(id))return;
    panel.show(hit,false);const video=root.querySelector<HTMLVideoElement>('video.lesson');if(root.querySelector<HTMLInputElement>('#sound-pause-lecture')?.checked&&video&&!video.paused)video.pause();},state=>{
    if(!session.current(id))return;
    session.state(id,state);
    if(!session.current(id))capture=undefined;
    status(state);
  },navigator.mediaDevices,getActivePersonalProfile());
  // AudioContext construction can fail synchronously before listen returns.
  if(!session.current(id))return;
  capture=next;status('loading');void next.ready;
 };
 panel.bind(start,stop);
 root.addEventListener('switch-start',stop);root.addEventListener('lecture-play',stop);
 root.addEventListener('sound-training-start',()=>{training=true;stop();status('off');});
 root.addEventListener('sound-training-end',()=>{training=false;status('stopped');});
 root.addEventListener('personal-profile-forgot',stop);
 return {session,stop,training:()=>training,active:()=>!!capture};
}
