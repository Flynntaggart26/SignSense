import type {Bounds} from './types';

export const DEFAULT_SWEEP_MS=3500;

export function sweepX(b:Bounds,elapsedMs:number,durationMs=DEFAULT_SWEEP_MS):number{
  const total=durationMs>0?durationMs:DEFAULT_SWEEP_MS;
  return b.xMin+(b.xMax-b.xMin)*Math.max(0,Math.min(1,elapsedMs/total));
}

export function createPlayback(step:(x:number,done:boolean)=>void){
  let frame=0,start=0,running=false,duration=DEFAULT_SWEEP_MS;
  return{
    play:(b:Bounds,durationMs=DEFAULT_SWEEP_MS)=>{
      if(running)return;
      running=true;
      duration=durationMs>0?durationMs:DEFAULT_SWEEP_MS;
      start=performance.now();
      const tick=(now:number)=>{
        if(!running)return;
        const elapsed=now-start,x=sweepX(b,elapsed,duration),done=elapsed>=duration;
        step(x,done);
        if(done){running=false;frame=0;return}
        frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    },
    stop:()=>{running=false;if(frame)cancelAnimationFrame(frame);frame=0},
    active:()=>running,
  };
}
