import {announce} from './actions';
import {t,onUiLangChange} from './ui/strings';
export type Passage={id:string,page:number,text:string,scan:boolean};
export type Reader={current:()=>Passage|null,go:(id:string)=>boolean,move:(delta:1|-1)=>void,view:(mode:'original'|'reading')=>void,replace:(file:File|string)=>Promise<boolean>};
export function mountReader(host:HTMLElement,replace:(file:File|string)=>Promise<boolean>=async()=>false):Reader {
 const root=host.closest<HTMLElement>('#app')??host.parentElement!;
 const elements=()=>Array.from(host.querySelectorAll<HTMLElement>('[data-passage]'));
 const selected=()=>host.querySelector<HTMLElement>('[aria-current=true]');
 const bounds=(el:HTMLElement)=>{const top=el.getBoundingClientRect().top-host.getBoundingClientRect().top+host.scrollTop;return [top,Math.max(top,top+el.getBoundingClientRect().height-host.clientHeight)];};
 const go=(id:string,narrating=false)=>{
  const el=elements().find(e=>e.dataset.passage===id);if(!el)return false;
  for(const p of elements()){const active=p===el;p.classList.toggle('focused',active);p.tabIndex=active?0:-1;if(active)p.setAttribute('aria-current','true');else p.removeAttribute('aria-current');}
  host.dispatchEvent(new Event('passagechange'));
  const scan=el.dataset.scan==='true';root.dataset.markable=String(!scan);
  const mark=root.querySelector<HTMLButtonElement>('#mark');if(mark)mark.disabled=scan||root.dataset.collecting==='true';
  if(scan)host.scrollTop=bounds(el)[0];else {
    const rect=el.getBoundingClientRect(),viewport=host.getBoundingClientRect();
    if(rect.top<viewport.top)host.scrollTop+=rect.top-viewport.top;
    else if(rect.bottom>viewport.bottom)host.scrollTop+=rect.bottom-viewport.bottom;
  }
  if(!narrating)announce(root,t(`Page ${el.dataset.page}. ${scan?'Scanned image. Text extraction and highlighting unavailable.':el.textContent??''}`,`Sayfa ${el.dataset.page}. ${scan?'Taranmış görüntü. Metin çıkarımı ve işaretleme kullanılamaz.':el.textContent??''}`));
  return true;
 };
 host.addEventListener('narrate-passage',event=>go((event as CustomEvent<string>).detail,true));
 const view=(mode:'original'|'reading')=>{host.classList.toggle('reading-view',mode==='reading');const el=selected();if(el)go(el.dataset.passage!);};
 const controls=document.createElement('div');controls.className='reader-controls';controls.innerHTML='<button type="button" id="original-view" data-action="original-view">Original view</button><button type="button" id="reading-view" data-action="reading-view">Reading view</button><label><span>Text size</span> <select><option value="100">100%</option><option value="125">125%</option><option value="150">150%</option><option value="200">200%</option></select></label><label><span>Line spacing</span> <select><option value="1.5">1.5</option><option value="2">2</option></select></label>';
 host.before(controls);
 const localize=()=>{
   controls.querySelector('#original-view')!.textContent=t('Original view','Orijinal görünüm');
   controls.querySelector('#reading-view')!.textContent=t('Reading view','Okuma görünümü');
   const labels=controls.querySelectorAll('label > span');
   if(labels[0])labels[0].textContent=t('Text size','Metin boyutu');
   if(labels[1])labels[1].textContent=t('Line spacing','Satır aralığı');
 };
 onUiLangChange(localize);
 localize();
 const buttons=controls.querySelectorAll('button');buttons[0].onclick=()=>view('original');buttons[1].onclick=()=>view('reading');
 const selects=controls.querySelectorAll('select');selects[0].onchange=()=>{host.style.setProperty('--reading-size',`${Number(selects[0].value)/100}rem`);selected()?.scrollIntoView({block:'nearest',behavior:'instant'});};selects[1].onchange=()=>{host.style.setProperty('--reading-spacing',selects[1].value);selected()?.scrollIntoView({block:'nearest',behavior:'instant'});};
 return {go,view,replace,current:()=>{const el=selected();return el?{id:el.dataset.passage!,page:Number(el.dataset.page),text:el.textContent??'',scan:el.dataset.scan==='true'}:null;},move:delta=>{
  const el=selected();if(!el)return;
  if(el.dataset.scan==='true'){const [top,bottom]=bounds(el);const target=Math.max(top,Math.min(bottom,host.scrollTop+delta*host.clientHeight*.8));if(Math.abs(target-host.scrollTop)>1){host.scrollTop=target;return;}}
  const next=elements()[elements().indexOf(el)+delta];if(next){go(next.dataset.passage!);if(delta<0&&next.dataset.scan==='true')host.scrollTop=bounds(next)[1];}
 }};
}


