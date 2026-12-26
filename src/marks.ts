import type {Passage} from './reader';
export function createMarks(){
 const saved=new Map<string,Passage>();
 let previous:{passage:Passage,present:boolean}|undefined;
 return {
  toggle(p:Passage){if(p.scan)return;previous={passage:{...p},present:saved.has(p.id)};if(saved.has(p.id))saved.delete(p.id);else saved.set(p.id,{...p});},
  list:()=>Array.from(saved.values(),p=>({...p})),
  undo(){if(!previous)return;const {passage,present}=previous;if(present)saved.set(passage.id,passage);else saved.delete(passage.id);previous=undefined;},
  clear(){saved.clear();previous=undefined;},
  restore(list:Passage[]){saved.clear();previous=undefined;for(const p of list){if(!p.scan)saved.set(p.id,{...p});}},
 };
}
