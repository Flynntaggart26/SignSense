import {mountReadAloud} from './readAloud';
import {t,onUiLangChange} from './ui/strings';
import './studio.css';
import './workspaces.css';

export function mountStudio(app:HTMLElement){
  mountReadAloud(app);
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
  const progress=document.createElement('div');
  progress.className='material-progress';
  const progressLabel=document.createElement('span');
  progressLabel.textContent=t('Reading position','Okuma konumu');
  const meter=document.createElement('progress');
  meter.setAttribute('aria-label',t('Reading position','Okuma konumu'));
  const strong=document.createElement('strong');
  progress.append(progressLabel,strong,meter);
  q('.sidebar-section').append(progress);
  const localizeProgress=()=>{
    progressLabel.textContent=t('Reading position','Okuma konumu');
    meter.setAttribute('aria-label',t('Reading position','Okuma konumu'));
  };
  onUiLangChange(localizeProgress);
  const reader=q('#reader');
  function position(){
    const pages=reader.querySelectorAll('.pdf-page');
    const current=reader.querySelector<HTMLElement>('[aria-current=true]');
    const total=pages.length||1;
    const number=Number(current?.dataset.page)||1;
    progress.querySelector('strong')!.textContent=number+' / '+total;
    const meter=progress.querySelector('progress')!;
    meter.max=total;meter.value=number;
  }
  reader.addEventListener('passagechange',position);position();
  const decorateGraph=()=>{
    const example=q<HTMLSelectElement>('#graph-example');
    const presets=document.createElement('div');presets.className='plot-presets';
    const curves=['M2 3Q12 40 22 3','M1 12Q6 -6 12 12T23 12','M2 21C9 -15 15 39 22 3','M2 3Q12 39 22 3M2 18L22 6'];
    for(const [i,option] of Array.from(example.options).entries()){
      const button=document.createElement('button');
      button.innerHTML='<svg class="desk-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+curves[i]+'"/></svg>'+option.text;
      button.onclick=()=>{example.selectedIndex=i;example.dispatchEvent(new Event('change'))};
      presets.append(button);
    }
    const markPreset=()=>Array.from(presets.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===example.selectedIndex)));
    example.addEventListener('change',markPreset);markPreset();
    for(const id of ['#graph-plot','#graph-csv'])q(id).addEventListener(id==='#graph-csv'?'change':'click',()=>{
      for(const button of presets.children)button.setAttribute('aria-pressed','false');
    });
    q('.graph-form').before(presets);
  };
  if(app.querySelector('#graph-title'))decorateGraph();
  else app.addEventListener('graph-mounted',decorateGraph,{once:true});
}
