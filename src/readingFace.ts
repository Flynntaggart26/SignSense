import {makeGate,threshold,type Profile,type Hold} from './motionGate';
import {createFaceSource, type HeadFrame} from './graph/headSource';

type Direction = 'next' | 'back';

// A sustained movement produces one step. Returning to center arms the next step.
export function mountReadingFace(host: HTMLElement, navigate: (direction: Direction) => void) {
  const source = createFaceSource();
  host.innerHTML = `
    <label>Navigation method <select><option value="tilt">Head tilt</option><option value="gaze">Eye gaze</option></select></label>
    <label>Multi-page PDF <select id="motion-step"><option value="page">Turn page</option><option value="passage">Move by passage</option></select></label>
    <label>Movement <select id="motion-profile"><option value="small">Small movement</option><option value="standard" selected>Standard</option><option value="large">Large movement</option></select></label>
    <label>Hold for <select id="motion-hold"><option value="500">0.5 seconds</option><option value="700" selected>0.7 seconds</option><option value="1100">1.1 seconds</option></select></label>
    <button type="button" id="motion-start">Start</button>
    <button type="button" id="motion-calibrate" disabled>Calibrate</button>
    <label><input type="checkbox"> Reverse direction</label>
    <label><input type="checkbox" id="motion-practice"> Practice without turning pages</label>
    <p role="status">Start the camera, look forward and calibrate. Video stays on this device.</p>
    <p class="motion-help"></p>`;
  const select = host.querySelector('select')!;
  const reverse = host.querySelector('input')!;
  const start = host.querySelector<HTMLButtonElement>('#motion-start')!;
  const calibrate = host.querySelector<HTMLButtonElement>('#motion-calibrate')!;
  const status = host.querySelector<HTMLElement>('[role=status]')!;
  const help = host.querySelector<HTMLElement>('.motion-help')!;
  const practice=host.querySelector<HTMLInputElement>('#motion-practice')!;
  const profile=host.querySelector<HTMLSelectElement>('#motion-profile')!;
  const hold=host.querySelector<HTMLSelectElement>('#motion-hold')!;
  const newGate=()=>makeGate(threshold(select.value==='tilt'?'tilt':'gaze',profile.value as Profile),Number(hold.value) as Hold);
  let gate=newGate();
  let running=false, ready=false, generation=0;
  let center:number|undefined, last=-Infinity;
  const samples:number[]=[];
  const instructions=()=>{
    const [next,back]=select.value==='tilt'?['Tilt down','tilt up']:['Look right','look left'];
    help.textContent=next+' for '+(reverse.checked?'back':'next')+', '+back+' for '+(reverse.checked?'next':'back')+'. Hold for '+Number(hold.value)/1000+' seconds, then return to center. Works with handouts and cards.';
  };
  instructions();
  function reset(){
    center=undefined; gate=newGate();
    samples.length=0; last=-Infinity; calibrate.disabled=true;
  }
  function stop(message='Camera off. Select Start to resume.'){
    if(!running)return;
    generation++; running=false;ready=false;reset();source.stop();
    start.textContent='Start';status.textContent=message;
  }
  start.onclick=async()=>{
    if(running){stop();return}
    const ticket=++generation;
    running=true;start.textContent='Stop';status.textContent='Starting camera…';
    try{
      await source.start();
      if(ticket!==generation)return;
      ready=true;status.textContent='Look forward with both eyes open, then calibrate.';
    }catch{if(ticket===generation)stop('Camera unavailable. Check camera permission or use the arrow keys.')}
  };
  host.querySelector<HTMLSelectElement>('#motion-step')!.onchange=profile.onchange=hold.onchange=practice.onchange=select.onchange=reverse.onchange=()=>{
    instructions();reset();
    if(running)status.textContent='Controls changed. Look forward and calibrate again.';
  };
  calibrate.onclick=()=>{
    if(!ready || samples.length<3 || performance.now()-last>350){
      status.textContent='Waiting for a clear face. Look forward and try again.';return;
    }
    center=samples.reduce((a,b)=>a+b,0)/samples.length;
    gate.reset();
    status.textContent=practice.checked?'Calibrated. Practice only.':'Calibrated. Navigation is active.';
  };
  source.subscribe((frame:HeadFrame)=>{
    if(!running)return;
    if(frame.status){stop('Camera unavailable. Check camera permission or use the arrow keys.');return}
    if(!ready)return;
    const tilt=select.value==='tilt';
    const value=tilt?frame.pitch:frame.gazeX;
    if(frame.at-last>350){samples.length=0}
    if(frame.at-last>1000 && center!==undefined){
      reset();status.textContent='Tracking interrupted. Look forward and calibrate again.';
    }
    if(value==null||!Number.isFinite(value)||performance.now()-frame.at>350){
      gate.step(null,frame.at);calibrate.disabled=true;return;
    }
    last=frame.at;samples.push(value);if(samples.length>10)samples.shift();
    calibrate.disabled=samples.length<3;
    if(center===undefined)return;
    const delta=(value-center)*(reverse.checked?-1:1);
    const direction=gate.step(delta,frame.at);
    if(!direction)return;
    if(practice.checked)status.textContent='Practice: '+direction+'. Return to center.';
    else navigate(direction);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',()=>stop());
  return {stop:()=>stop(),active:()=>running};
}
