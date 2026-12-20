export type Bounds = {xMin:number; xMax:number; yMin:number; yMax:number};
export type XY = {x:number; y:number};
export type Fn = (x:number)=>number|null;
export type Source = {f:string; g?:string}|{rows:XY[]};
export type Curve = 'f'|'g';
export type Point = XY & {kind:'root'|'min'|'max'|'intersection';curve:Curve|'both'};
export type Plot = {bounds:Bounds;segments:Record<Curve,XY[][]>;points:Point[];notes:string[]};
