import type {Label} from './gesture';
export type Trial={session:number;trial:number;label:Label;x:number[]};
export function csv(rows:Trial[]):string{
 const seen=new Set<string>();const labels:Label[]=['neutral','point','fist','palm','pinch'];
 const header=['session','trial','label',...Array.from({length:63},(_,i)=>`f${i}`)].join(',');
 const output=rows.map(row=>{if(!Number.isInteger(row.session)||row.session<1||row.session>5||!Number.isInteger(row.trial)||row.trial<1||row.trial>75||!labels.includes(row.label)||row.x.length!==63||Array.from({length:63},(_,i)=>row.x[i]).some(v=>!Number.isFinite(v)))throw new Error('Malformed trial row');const key=`${row.session}:${row.trial}`;if(seen.has(key))throw new Error('Duplicate session/trial pair');seen.add(key);return [row.session,row.trial,row.label,...row.x].join(',');});
 return [header,...output].join('\n');
}
