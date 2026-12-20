import {listen,type Capture,type State} from './capture';
import type {Kind} from './events';
import type {SoundPanel} from './panel';

export function mountSoundController(root:HTMLElement,panel:SoundPanel){
 let capture:Capture|undefined,training=false;
 const status=(s:State)=>{panel.state(s);const start=root.querySelector<HTMLButtonElement>('#sound-start'),stop=root.querySelector<HTMLButtonElement>('#sound-stop');if(start)start.disabled=!!capture||training;if(stop)stop.disabled=!capture;};
 const stop=()=>{const current=capture;if(!current)return;capture=undefined;current.stop();};
 const start=(kinds:Kind[])=>{
  if(capture||training)return;
  const blocked=root.dataset.collecting==='true'||!!root.querySelector('#demo-stop:not([hidden])')||!!root.querySelector('#camera-stop:not([hidden])');
  if(blocked){const state=root.querySelector<HTMLElement>('#sound-state');if(state)state.textContent='Stop the camera, demo, or collection before listening.';return;}
  capture=listen(kinds,hit=>{panel.show(hit,false);const video=root.querySelector<HTMLVideoElement>('video.lesson');if(root.querySelector<HTMLInputElement>('#sound-pause-lecture')?.checked&&video&&!video.paused)video.pause();},state=>{if(state==='stopped'||state==='error')capture=undefined;status(state);});status('loading');void capture.ready;
 };
 panel.bind(start,stop);
 root.addEventListener('switch-start',stop);root.addEventListener('lecture-play',stop);
 root.addEventListener('sound-training-start',()=>{training=true;stop();status('off');});
 root.addEventListener('sound-training-end',()=>{training=false;status('stopped');});
 return {stop,training:()=>training,active:()=>!!capture};
}
