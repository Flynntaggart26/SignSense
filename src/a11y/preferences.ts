export const AUTO_READ_KEY='signsense:auto-read';

export type AutoReadPreference={
  enabled:()=>boolean;
  set:(enabled:boolean)=>void;
};

export function mountAutoReadPreference(storage?:Pick<Storage,'getItem'|'setItem'>):AutoReadPreference{
  let fallback=false;
  const store=()=>{
    if(storage)return storage;
    try{return typeof localStorage!=='undefined'?localStorage:undefined;}catch{return undefined;}
  };
  const enabled=()=>{
    const target=store();
    if(!target)return fallback;
    try{return target.getItem(AUTO_READ_KEY)==='true';}catch{return fallback;}
  };
  const set=(next:boolean)=>{
    fallback=!!next;
    const target=store();
    if(!target)return;
    try{target.setItem(AUTO_READ_KEY,next?'true':'false');}catch{}
  };
  return {enabled,set};
}
