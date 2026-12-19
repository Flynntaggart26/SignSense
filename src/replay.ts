import type {Label,Point} from './gesture';
export function replay(emit:(pose:Label,points:Point[],ms:number)=>void,select:(tab:'PDF'|'Cards'|'Lecture')=>void):()=>void{
 const points:Point[]=Array.from({length:21},(_,i)=>({x:.25+(i%4)*.04,y:.2+Math.floor(i/4)*.055,z:(i%3)*.01}));
 const events:{at:number;label:Label}[]=[{at:1000,label:'point'},{at:4000,label:'pinch'},{at:12000,label:'palm'},{at:21000,label:'palm'},{at:26000,label:'palm'}];
 const start=performance.now();let selected=-1,timer=window.setInterval(()=>{const ms=performance.now()-start;if(ms>=30000){window.clearInterval(timer);emit('neutral',points,ms);return;}const tab=ms>=20000?'Lecture':ms>=10000?'Cards':'PDF',key=tab==='PDF'?0:tab==='Cards'?1:2;if(key!==selected){selected=key;select(tab);}const active=events.find(e=>ms>=e.at&&ms<e.at+1000);emit(active?.label??'neutral',points,ms);},50);
 return ()=>window.clearInterval(timer);
}
