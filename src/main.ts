import {mountStudy,type Command} from './study';
import {start} from './camera';
import type {Point} from './gesture';
import './style.css';

const dispatch:(command:Command)=>void=mountStudy(document.querySelector<HTMLElement>('#app')!);
const header=document.querySelector('header');
if(header){
 const panel=document.createElement('section');panel.className='camera-panel';
 panel.innerHTML='<div class="camera-copy"><strong>Optional hand control</strong><span id="camera-state" role="status">Camera off · your video stays on this device</span></div><button id="camera-start" type="button">Start camera</button><button id="camera-stop" type="button" hidden>Stop camera</button><div class="preview" hidden><video id="camera-video" muted playsinline></video><canvas id="camera-overlay"></canvas></div>';
 header.insertAdjacentElement('afterend',panel);
 let session:ReturnType<typeof start>|undefined;
 const state=document.querySelector<HTMLElement>('#camera-state')!,startButton=document.querySelector<HTMLButtonElement>('#camera-start')!,stopButton=document.querySelector<HTMLButtonElement>('#camera-stop')!,preview=document.querySelector<HTMLElement>('.preview')!,video=document.querySelector<HTMLVideoElement>('#camera-video')!,canvas=document.querySelector<HTMLCanvasElement>('#camera-overlay')!;
 const draw=(image:Point[])=>{const ctx=canvas.getContext('2d')!;if(video.srcObject)canvas.dataset.frames=String(Number(canvas.dataset.frames||0)+1);canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#6ae0a7';ctx.lineWidth=3;const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];for(const [a,b] of links)if(image[a]&&image[b]){ctx.beginPath();ctx.moveTo(image[a].x*canvas.width,image[a].y*canvas.height);ctx.lineTo(image[b].x*canvas.width,image[b].y*canvas.height);ctx.stroke();}ctx.fillStyle='#f2c45a';for(const p of image){ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,5,0,Math.PI*2);ctx.fill();}};
 const stop=()=>{session?.stop();session=undefined;preview.hidden=true;startButton.hidden=false;startButton.disabled=false;stopButton.hidden=true;state.textContent='Camera off · your video stays on this device';};
 startButton.onclick=()=>{startButton.disabled=true;state.textContent='Waiting for camera permission…';preview.hidden=false;canvas.dataset.frames='0';let current:ReturnType<typeof start>;current=start(video,draw,undefined,()=>{if(session===current){stop();state.textContent='Camera processing stopped. You can retry or use buttons and keys.';}});session=current;void current.ready.then(()=>{if(session===current){state.textContent='Camera on · one hand';startButton.hidden=true;stopButton.hidden=false;}}).catch(error=>{if(session===current){stop();state.textContent=`Camera unavailable: ${error instanceof Error?error.message:'permission denied'}. You can still use buttons and keys.`;}});};
 stopButton.onclick=stop;
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',stop);
}
export {dispatch};
