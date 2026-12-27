import {describePlot,overviewSpeech} from './overview';
import {mountValueTable} from './valueTable';
import {t,onUiLangChange} from '../ui/strings';
import type {Curve,Plot} from './types';

const format=(n:number)=>Number(n.toFixed(3)).toFixed(3);
const labels=()=>({
  root:t('Root','Kök'),
  min:t('Minimum','En düşük nokta'),
  max:t('Maximum','En yüksek nokta'),
  intersection:t('Intersection','Kesişim'),
});
const directions=()=>({
  rising:t('rising','yükselen'),
  falling:t('falling','düşen'),
  flat:t('flat','yatay'),
});

export function mountOverview(host:HTMLElement,stop:()=>void,jump:(x:number)=>void,readAloud?:(text:(lang:'en'|'tr')=>string)=>void){
  const renderLabels=()=>{
    host.querySelector('#overview-open')!.textContent=t('Graph overview','Grafiğe genel bakış');
    host.querySelector('#overview-open')!.setAttribute('aria-label',t('Graph overview','Grafiğe genel bakış'));
    host.querySelector('h3')!.textContent=t('Graph overview','Grafiğe genel bakış');
    host.querySelector('h3')!.setAttribute('lang',t('en','tr'));
    host.querySelector('#overview-read')!.textContent=t('Read overview aloud','Genel bakışı sesli oku');
  };
  host.innerHTML=`<button type="button" id="overview-open" aria-expanded="false"
    aria-controls="overview-body" disabled>Graph overview</button>
    <section id="overview-body" aria-labelledby="overview-heading" tabindex="-1" hidden>
      <h3 id="overview-heading">Graph overview</h3>
      <p id="overview-note">Approximate · Visible samples only</p>
      <p id="overview-count"></p><ol></ol><div class="overview-points"></div>
      <button type="button" id="overview-read" disabled>Read overview aloud</button>
    </section>`;
  const toggle=host.querySelector<HTMLButtonElement>('#overview-open')!;
  const body=host.querySelector('section')!;
  const readButton=host.querySelector<HTMLButtonElement>('#overview-read')!;
  const renderLanguage=()=>{
    renderLabels();
    host.querySelector('#overview-note')!.textContent=t('Approximate · Visible samples only','Yaklaşık · Yalnız görünen örnekler');
    host.querySelector('#overview-note')!.setAttribute('lang',t('en','tr'));
    body.setAttribute('lang',t('en','tr'));
  };
  renderLanguage();
  const updateValues=mountValueTable(body);
  let last:{plot:Plot;curve:Curve;hasG:boolean}|undefined;
  onUiLangChange(()=>{renderLanguage();if(last)update(last.plot,last.curve,last.hasG);});
  function expand(open:boolean){
    if(open)stop();
    body.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    (open?body:toggle).focus();
  }
  toggle.onclick=()=>expand(body.hidden);
  readButton.onclick=()=>{
    if(!last||!readAloud)return;
    stop();
    readAloud(lang=>overviewSpeech(last!.plot,last!.curve,lang));
  };
  host.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!body.hidden){e.preventDefault();expand(false)}
  });
  function update(plot:Plot,curve:Curve,hasG:boolean){
    last={plot,curve,hasG};
    const {runs,total,points}=describePlot(plot,curve);
    toggle.disabled=false;
    readButton.disabled=!readAloud;
    const countEl=body.querySelector<HTMLElement>('#overview-count')!;
    countEl.textContent=curve+'(x) · '+(total?
      t('Showing '+runs.length+' of '+total+' intervals',' '+runs.length+' / '+total+' aralık gösteriliyor'):t('No continuous samples in view','Görünümde sürekli örnek yok'));
    countEl.dataset.empty=String(total===0);
    const names=directions(),pointLabels=labels();
    body.querySelector('ol')!.replaceChildren(...runs.map(run=>{
      const item=document.createElement('li');
      item.textContent=`${names[run.direction]} ${t('from','başlangıç')} ${format(run.from)} ${t('to','bitiş')} ${format(run.to)}`;
      return item;
    }));
    body.querySelector('.overview-points')!.replaceChildren(...points.map(point=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=`${pointLabels[point.kind]} ${t('at x','x noktasında')} ${format(point.x)}`;
      button.onclick=()=>jump(point.x);
      return button;
    }));
    updateValues(plot,hasG);
  }
  return {update};
}
