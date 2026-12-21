export type Profile='small'|'standard'|'large';
export type Hold=500|700|1100;
type Direction='next'|'back';

export function threshold(method:'tilt'|'gaze',profile:Profile):number {
  const limits={tilt:{small:7,standard:12,large:18},gaze:{small:.06,standard:.09,large:.14}};
  return limits[method][profile];
}

export function makeGate(limit:number,hold:Hold) {
  let candidate:Direction|undefined, neutralSince:number|undefined;
  let since=0, last=-Infinity, armed=true;
  const interrupt=()=>{candidate=undefined; neutralSince=undefined};
  function step(delta:number|null,at:number):Direction|null{
    if(!Number.isFinite(at)||at<=last){interrupt();return null}
    if(at-last>350)interrupt();
    last=at;
    if(delta===null||!Number.isFinite(delta)){interrupt();return null}
    if(Math.abs(delta)<limit){
      candidate=undefined;
      if(Math.abs(delta)<limit*.55){
        neutralSince??=at;
        if(at-neutralSince>=350)armed=true;
      }else neutralSince=undefined;
      return null;
    }
    neutralSince=undefined;
    if(!armed)return null;
    const direction=delta<0?'next':'back';
    if(candidate!==direction){candidate=direction;since=at}
    if(at-since<hold)return null;
    armed=false;candidate=undefined;
    return direction;
  }
  return {step,reset(){interrupt();last=-Infinity;armed=true}};
}
