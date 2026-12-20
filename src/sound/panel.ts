import {catalog} from './catalog';
import type {Hit,Kind} from './events';
import {stopHaptics,vibrate} from './haptics';
import {beginTeaching,type TeachingSession} from './teach';
import './panel.css';
import {prepareOffline} from './offline';

export type State='off'|'loading'|'permission'|'warming'|'listening'|'stopped'|'error';
export type SoundPanel={show:(hit:Hit,simulated:boolean)=>void;state:(s:State)=>void;clear:()=>void;bind:(start:(k:Kind[])=>void,stop:()=>void)=>void};
const kinds:Kind[]=['bell','knock','phone','alarm','personal'];
const labels:Record<Kind,string>={bell:'Possible doorbell',knock:'Possible knock',phone:'Possible phone ring',alarm:'Possible alarm sound',personal:'Possible match'};

export function mountSound(root:HTMLElement):SoundPanel {
 const section=document.createElement('section');section.className='sound-panel';section.setAttribute('aria-label','Sound alerts');
 section.innerHTML=`<div class="sound-panel-head"><div><p class="eyebrow">OPTIONAL · ON DEVICE</p><h2>Sound alerts</h2><p id="sound-state" role="status">Microphone off</p></div><button type="button" id="sound-toggle" data-action="sound-toggle">Close sound alerts</button></div>
 <div class="sound-panel-controls"><label>Alert type <select id="sound-kind">${kinds.map(k=>`<option value="${k}">${labels[k]}</option>`).join('')}</select></label><button type="button" id="sound-try" data-action="sound-try">Try an alert</button><button type="button" id="sound-start" data-action="sound-start" disabled>Start listening</button><button type="button" id="sound-stop" data-action="sound-stop" disabled>Stop listening</button><button type="button" id="teach-open">Teach a sound</button></div>
 <section id="sound-teach" class="sound-teach" aria-label="Teach a sound" hidden><h3>Teach a sound</h3><p>Teaching uses your microphone only after each button press. Audio is processed on this device and is not saved. Normal sound alerts are off during teaching.</p><label>Sound type <select id="teach-kind"><option value="bell">Doorbell</option><option value="kettle">Kettle whistle</option></select></label><label>Optional name <input id="teach-name" maxlength="40" autocomplete="off"></label><p id="teach-status" role="status">Ready when the on-device model is available.</p><div class="sound-teach-actions"><button type="button" id="teach-background">Sample background</button><button type="button" id="teach-example-1">Capture example 1</button><button type="button" id="teach-example-2">Capture example 2</button><button type="button" id="teach-example-3">Capture example 3</button><button type="button" id="teach-verify">Test sound</button><button type="button" id="use-profile" disabled>Use this sound</button><button type="button" id="teach-cancel">Cancel training</button></div></section>
 <button type="button" id="offline-prepare">Prepare offline</button><p id="offline-status" role="status">Offline files have not been prepared.</p>
 <p class="sound-note">Sound alerts only listen after you start them. Audio stays on this device.</p>
 <div id="sound-alert" class="sound-alert" hidden><span class="sound-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M8 22h6l15-12v28L14 26H8z"/><path d="M35 17q8 7 0 14M39 12q13 12 0 24"/></svg></span><div><strong id="sound-alert-title"></strong><p id="sound-alert-meta"></p><span id="sound-haptic-status" role="status"></span></div><button type="button" id="sound-dismiss" data-action="sound-dismiss">Dismiss</button></div>
 <label class="sound-haptic"><input type="checkbox" id="sound-haptic-toggle"> Enable vibration</label><label><input type="checkbox" id="sound-pause-lecture"> Pause lecture when an alert is detected</label><ol id="sound-history" aria-label="Recent sound alerts"></ol><button type="button" id="sound-clear">Clear history</button>`;
 root.append(section);
 const $=<T extends HTMLElement>(sel:string)=>section.querySelector<T>(sel)!;
 const stateText=$<HTMLElement>('#sound-state'),alert=$<HTMLElement>('#sound-alert'),title=$<HTMLElement>('#sound-alert-title'),meta=$<HTMLElement>('#sound-alert-meta'),hapticStatus=$<HTMLElement>('#sound-haptic-status'),history=$<HTMLOListElement>('#sound-history'),kind=$<HTMLSelectElement>('#sound-kind'),toggle=$<HTMLButtonElement>('#sound-toggle');
 let teaching:TeachingSession|undefined;
 $<HTMLButtonElement>('#offline-prepare').onclick=async()=>{$<HTMLButtonElement>('#offline-prepare').disabled=true;const result=await prepareOffline();$<HTMLElement>('#offline-status').textContent=result==='ready'?'Ready offline':'Offline preparation unavailable';$<HTMLButtonElement>('#offline-prepare').disabled=false;};
 const startButton=$<HTMLButtonElement>('#sound-start'),stopButton=$<HTMLButtonElement>('#sound-stop');let startLive:(k:Kind[])=>void=()=>{},stopLive=()=>{};
 startButton.disabled=false;startButton.onclick=()=>startLive([kind.value as Kind]);stopButton.onclick=()=>stopLive();
 $<HTMLButtonElement>('#teach-open').onclick=()=>{ $<HTMLElement>('#sound-teach').hidden=false; teaching?.cancel(); section.dispatchEvent(new CustomEvent('sound-training-start',{bubbles:true})); teaching=beginTeaching(section); };
 $<HTMLButtonElement>('#teach-cancel').onclick=()=>{ $<HTMLElement>('#sound-teach').hidden=true; teaching?.cancel(); teaching=undefined; section.dispatchEvent(new CustomEvent('sound-training-end',{bubbles:true})); };
 const setState=(s:State)=>{const map:Record<State,string>={off:'Microphone off',loading:'Loading sound model',permission:'Microphone permission needed',warming:'Waiting for first sound result',listening:'Listening',stopped:'Stopped',error:'Sound alerts unavailable'};stateText.textContent=map[s];};
 toggle.onclick=()=>{section.hidden=!section.hidden;toggle.textContent=section.hidden?'Open sound alerts':'Close sound alerts';if(section.hidden)stopHaptics();};
 const show=(hit:Hit,simulated:boolean)=>{const item=catalog[hit.kind];title.textContent=item.title;meta.textContent=`${simulated?'Simulation · ':''}${new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}`;alert.hidden=false;alert.style.setProperty('--sound-accent',item.color);alert.setAttribute('role',hit.kind==='alarm'?'alert':'status');const enabled=$<HTMLInputElement>('#sound-haptic-toggle').checked, supported=typeof navigator.vibrate==='function';const worked=vibrate(hit.kind,enabled);hapticStatus.textContent=!supported||enabled&&!worked?'Visual alerts only':'';if(!simulated){const li=document.createElement('li');li.textContent=`${item.title} · ${meta.textContent}`;history.prepend(li);while(history.children.length>10)history.lastElementChild?.remove();}};
 $<HTMLButtonElement>('#sound-try').onclick=()=>{const button=$<HTMLButtonElement>('#sound-try');show({kind:kind.value as Kind,at:performance.now()},true);button.focus();};
 $<HTMLButtonElement>('#sound-dismiss').onclick=()=>{alert.hidden=true;};$<HTMLButtonElement>('#sound-clear').onclick=()=>{history.replaceChildren();};
 const clear=()=>{history.replaceChildren();alert.hidden=true;stopHaptics();};window.addEventListener('pagehide',stopHaptics);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHaptics();});
 return {show,state:setState,clear,bind(start,stop){startLive=start;stopLive=stop;}};
}
