import {createFaceSource, type HeadFrame} from './graph/headSource';

type Direction = 'next' | 'back';

// A sustained movement produces one step. Returning to center arms the next step.
export function mountReadingFace(host: HTMLElement, navigate: (direction: Direction) => void) {
  const source = createFaceSource();
  host.innerHTML = `
    <label>Navigation method <select><option value="tilt">Head tilt</option><option value="gaze">Eye gaze</option></select></label>
    <label>Multi-page PDF <select id="motion-step"><option value="page">Turn page</option><option value="passage">Move by passage</option></select></label>
    <button type="button" id="motion-start">Start</button>
    <button type="button" id="motion-calibrate" disabled>Calibrate</button>
    <label><input type="checkbox"> Reverse direction</label>
    <p role="status">Start the camera, look forward and calibrate. Video stays on this device.</p>
    <p class="motion-help"></p>`;
  const select = host.querySelector('select')!;
  const reverse = host.querySelector('input')!;
  const start = host.querySelector<HTMLButtonElement>('#motion-start')!;
  const calibrate = host.querySelector<HTMLButtonElement>('#motion-calibrate')!;
  const status = host.querySelector<HTMLElement>('[role=status]')!;
  const help = host.querySelector<HTMLElement>('.motion-help')!;
  let running=false, ready=false, armed=true, generation=0;
  let center:number|undefined, last=-Infinity, neutralSince:number|undefined;
  let candidate:Direction|undefined, since=0;
  const samples:number[]=[];
  const instructions=()=>{
    const [next,back]=select.value==='tilt'?['Tilt down','tilt up']:['Look right','look left'];
    help.textContent=next+' for '+(reverse.checked?'back':'next')+', '+back+' for '+(reverse.checked?'next':'back')+'. Hold for 0.7 seconds, then return to center. Works with handouts and cards.';
  };
  instructions();
  function reset(){
    center=undefined; candidate=undefined; neutralSince=undefined; armed=true;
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
  select.onchange=reverse.onchange=()=>{
    instructions();reset();
    if(running)status.textContent='Controls changed. Look forward and calibrate again.';
  };
  calibrate.onclick=()=>{
    if(!ready || samples.length<3 || performance.now()-last>350){
      status.textContent='Waiting for a clear face. Look forward and try again.';return;
    }
    center=samples.reduce((a,b)=>a+b,0)/samples.length;
    armed=true; candidate=undefined;neutralSince=undefined;
    status.textContent='Calibrated. Navigation is active.';
  };
  source.subscribe((frame:HeadFrame)=>{
    if(!running)return;
    if(frame.status){stop('Camera unavailable. Check camera permission or use the arrow keys.');return}
    if(!ready)return;
    const tilt=select.value==='tilt';
    const value=tilt?frame.pitch:frame.gazeX;
    if(frame.at-last>350){candidate=undefined;neutralSince=undefined;samples.length=0}
    if(frame.at-last>1000 && center!==undefined){
      reset();status.textContent='Tracking interrupted. Look forward and calibrate again.';
    }
    if(value==null||!Number.isFinite(value)||performance.now()-frame.at>350){
      candidate=undefined;neutralSince=undefined;calibrate.disabled=true;return;
    }
    last=frame.at;samples.push(value);if(samples.length>10)samples.shift();
    calibrate.disabled=samples.length<3;
    if(center===undefined)return;
    const delta=(value-center)*(reverse.checked?-1:1);
    const threshold=tilt?12:.09;
    if(Math.abs(delta)<threshold){
      candidate=undefined;
      if(Math.abs(delta)<threshold*.55){
        neutralSince??=frame.at;
        if(frame.at-neutralSince>=350)armed=true;
      }else neutralSince=undefined;
      return;
    }
    neutralSince=undefined;
    if(!armed)return;
    const direction=delta<0?'next':'back';
    if(candidate!==direction){candidate=direction;since=frame.at}
    else if(frame.at-since>=700){
      armed=false;candidate=undefined;navigate(direction);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',()=>stop());
  return {stop:()=>stop(),active:()=>running};
}
