import {detector,type Kind} from './events';

export type VerificationFrame={scores:Float32Array;personal:number};

/** Require two overlapping, independent live-rule checks to confirm the taught sound. */
export function verifyPersonalWindows(frames:VerificationFrame[],kind:'bell'|'kettle'):boolean {
  if(frames.length<4)return false;
  let checks=0,positive=0;
  for(let start=0;start+2<frames.length;start++){
    checks++;
    const step=detector(['personal'],kind);
    let hit=false;
    for(let offset=0;offset<3;offset++){
      const frame=frames[start+offset];
      if(step(frame.scores,(start+offset)*480,frame.personal).some(event=>event.kind==='personal'))hit=true;
    }
    if(hit)positive++;
  }
  return checks>=2&&positive>=2;
}
