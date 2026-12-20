import type {XY} from './types';

const numeric=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const lineError=(line:number,reason:string):Error=>new Error(`CSV line ${line}: ${reason}`);

export function parseCSV(s:string):XY[] {
  if(typeof s!=='string') throw new Error('CSV must be UTF-8 text');
  if(new TextEncoder().encode(s).byteLength>1024*1024) throw new Error('CSV exceeds 1 MiB');
  if(s.startsWith('\uFEFF')) throw lineError(1,'UTF-8 BOM is not allowed');
  const lines=s.split(/\r?\n/);
  if(lines.at(-1)==='') lines.pop();
  let start=0;
  if(lines[0]?.trim().toLowerCase()==='x,y') start=1;
  const count=lines.length-start;
  if(count<2||count>5000) throw new Error('CSV must contain 2 to 5000 data rows');
  const rows:XY[]=[];
  for(let i=start;i<lines.length;i++) {
    const fields=lines[i].split(',');
    if(fields.length!==2) throw lineError(i+1,'expected exactly two columns');
    if(fields.some(v=>v.trim()==='')) throw lineError(i+1,'empty field');
    const values=fields.map(v=>v.trim());
    if(values.some(v=>!numeric.test(v))) throw lineError(i+1,'expected numeric X,Y values');
    const [x,y]=values.map(Number);
    if(!Number.isFinite(x)||!Number.isFinite(y)) throw lineError(i+1,'values must be finite');
    if(rows.length && x<=rows[rows.length-1].x) throw lineError(i+1,'X must be strictly increasing');
    rows.push({x,y});
  }
  return rows;
}
