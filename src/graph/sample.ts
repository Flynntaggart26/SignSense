import type {Curve,Plot} from './types';

// Pure lookup kept separate from mathAnalyzer so UI modules that only need to
// sample a rendered plot never pull mathjs into the reading entry chunk.
export function sample(p:Plot,c:Curve,x:number):number|null {
 if(!Number.isFinite(x))return null;for(const seg of p.segments[c])for(let i=1;i<seg.length;i++){const a=seg[i-1],z=seg[i];if(x>=a.x&&x<=z.x){if(x===a.x)return a.y;if(x===z.x)return z.y;return a.y+(z.y-a.y)*(x-a.x)/(z.x-a.x);}}return null;
}
