import {installMode} from './mode';
import {t} from '../ui/strings';
import type {Input} from './GraphModePanel';

type MountedGraph={enter:()=>void;leave:()=>void;move:(x:number,source:Input)=>void};

// The graph panel, its CSS and mathjs-backed analysis worker are loaded on first
// use so the reading workspace starts without downloading graph code.
export function mountGraphMode(root:HTMLElement):{mode:ReturnType<typeof installMode>;sync:()=>void} {
 const mode=installMode(root);
 const panel=root.querySelector<HTMLElement>('#graph-panel')!;
 let graph:MountedGraph|null=null;
 let loading:Promise<void>|null=null;
 let active=false;
 let pendingAction:string|null=null;
 const runAction=(id:string)=>{
  if(mode.get()!=='GRAPH_MODE')return;
  const button=panel.querySelector<HTMLButtonElement>('#'+id);
  if(button)button.click();else pendingAction=id;
 };
 const syncLoaded=()=>{
  if(!graph)return;
  if(mode.get()==='GRAPH_MODE'){
   if(!active){active=true;graph.enter();}
  }else if(active){active=false;graph.leave();}
 };
 const showLoadError=()=>{
  panel.querySelector('[data-graph-load-error]')?.remove();
  const error=document.createElement('p');
  error.dataset.graphLoadError='true';
  error.setAttribute('role','alert');
  error.textContent=t('Graph tools could not load. Check your connection and try again.','Grafik araçları yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.');
  panel.append(error);
 };
 const load=()=>{
  if(loading)return loading;
  panel.setAttribute('aria-busy','true');
  loading=import('./GraphModePanel').then(({mountGraph})=>{
   panel.removeAttribute('aria-busy');
   graph=mountGraph(panel);
   root.dispatchEvent(new CustomEvent('graph-mounted'));
   if(pendingAction){const action=pendingAction;pendingAction=null;runAction(action);}
   syncLoaded();
  }).catch(()=>{
   panel.removeAttribute('aria-busy');
   loading=null;
   showLoadError();
  });
  return loading;
 };
 const sync=()=>{
  if(mode.get()==='GRAPH_MODE'){
   panel.querySelector('[data-graph-load-error]')?.remove();
   if(graph)syncLoaded();else void load();
  }else if(graph&&active){
   active=false;graph.leave();
  }
 };
 root.addEventListener('click',()=>queueMicrotask(sync));
 root.addEventListener('graph-toggle',()=>{mode.set(mode.get()==='READING_MODE'?'GRAPH_MODE':'READING_MODE');sync();});
 root.addEventListener('graph-action',event=>{
  const id=(event as CustomEvent<string>).detail;
  if(graph)runAction(id);else{pendingAction=id;void load();}
 });
 return {mode,sync};
}
