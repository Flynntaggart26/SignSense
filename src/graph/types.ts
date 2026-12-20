export type Bounds = {xMin:number; xMax:number; yMin:number; yMax:number};
export type XY = {x:number; y:number};
export type Fn = (x:number)=>number|null;
export type Source = {f:string; g?:string}|{rows:XY[]};
