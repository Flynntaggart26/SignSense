import type {State} from './capture';

export function createStudySession(){
  let generation=0, active:number|undefined, live=false, pinned=false;
  const end=()=>{active=undefined;live=false;pinned=false};
  const current=(id:number)=>active===id;
  return {
    begin(){end();active=++generation;return active},
    current,
    state(id:number,value:State){
      if(!current(id))return;
      if(['off','stopped','interrupted','error'].includes(value)){end();return}
      live=value==='listening';
      if(!live)pinned=false;
    },
    pin(){pinned=live;return pinned},
    listening:()=>live,
    unpin(){pinned=false},
    pinned:()=>pinned,
    accepts:(id:number)=>current(id)&&live,
    end
  };
}
