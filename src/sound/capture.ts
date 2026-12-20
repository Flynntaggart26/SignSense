import type {Hit,Kind} from './events';
export type State='off'|'loading'|'permission'|'warming'|'listening'|'stopped'|'error';
export type Capture={ready:Promise<void>;stop:()=>void};

/** Fail closed until A3 supplies a verified, locally available YAMNet model. */
export function listen(_enabled:Kind[],_emit:(hit:Hit)=>void,state:(s:State)=>void,_devices:Pick<MediaDevices,'getUserMedia'>=navigator.mediaDevices):Capture {
  let stopped=false;
  const ready=Promise.resolve().then(()=>{
    if(stopped)return;
    state('error');
  });
  return {ready,stop:()=>{stopped=true;}};
}
