import type {Label} from './gesture';
export type Trial={session:number;trial:number;label:Label;x:number[]};
export function csv(rows:Trial[]):string{
 const seen=new Set<string>();const labels:Label[]=['neutral','point','fist','palm','pinch'];
 const header=['session','trial','label',...Array.from({length:63},(_,i)=>`f${i}`)].join(',');
 const output=rows.map(row=>{if(!Number.isInteger(row.session)||row.session<1||row.session>5||!Number.isInteger(row.trial)||row.trial<1||row.trial>75||!labels.includes(row.label)||row.x.length!==63||Array.from({length:63},(_,i)=>row.x[i]).some(v=>!Number.isFinite(v)))throw new Error('Malformed trial row');const key=`${row.session}:${row.trial}`;if(seen.has(key))throw new Error('Duplicate session/trial pair');seen.add(key);return [row.session,row.trial,row.label,...row.x].join(',');});
 return [header,...output].join('\n');
}

type CapturePhase = 'countdown' | 'waiting' | 'expired';
export function trialCapture(save: (trial: Trial) => void, status: (phase: CapturePhase) => void) {
  type Request = {trial: Omit<Trial,'x'>; generation: number; from: number; deadline: number};
  let request: Request | undefined;
  let countdown: ReturnType<typeof setTimeout> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  function cancel() {
    clearTimeout(countdown);
    clearTimeout(timeout);
    request = undefined;
  }
  function begin(trial: Request['trial'], generation: number) {
    cancel();
    const from = performance.now() + 3000;
    request = {trial, generation, from, deadline: from + 2000};
    status('countdown');
    countdown = setTimeout(() => status('waiting'), 3000);
    timeout = setTimeout(() => {
      cancel();
      status('expired');
    }, 5000);
  }
  function observe(generation: number, ms: number, x: number[] | null) {
    if (!request || request.generation !== generation || !x || !Number.isFinite(ms)) return;
    const now = performance.now();
    if (ms < request.from || now >= request.deadline || ms > now || now - ms > 150) return;
    const {trial} = request;
    cancel();
    save({...trial, x: x.slice()});
  }
  return {begin, observe, cancel};
}
