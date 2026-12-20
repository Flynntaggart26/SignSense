import {mountReadAloud} from './readAloud';
import './studio.css';

const symbols=[
 'M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3zM10 20q2 2 4 0M12 2v2',
 'M5 21V3h12v18M3 21h17M13 12h1M20 7l2-2M20 11h3',
 'M7 3H4q-2 1 0 7 3 8 11 11 6 2 6-1v-4l-6-2-2 2q-4-2-5-6l2-2zM14 4q5 1 6 6M14 8l2 2',
 'M3 18h18v3H3zM6 18v-6a6 6 0 0 1 12 0v6M12 1v2M3 4l2 2M19 6l2-2',
 'M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4'
];
export function mountStudio(app:HTMLElement){
  mountReadAloud(app);
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
  const progress=document.createElement('div');
  progress.className='material-progress';
  progress.innerHTML='<span>Reading position</span><strong></strong><progress aria-label="Reading position"></progress>';
  q('.sidebar-section').append(progress);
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
  const teach=q('#teach-open');
  teach.insertAdjacentHTML('afterbegin','<span aria-hidden="true">＋</span>');
  q('.sound-categories').append(teach);
  app.querySelectorAll<HTMLElement>('.sound-categories label').forEach((label,i)=>{
    const input=label.querySelector('input')!;
    const [title,detail]=label.textContent!.trim().split(' · ');
    const copy=document.createElement('span');copy.textContent=title;
    const subtitle=document.createElement('small');subtitle.textContent=detail??'';copy.append(subtitle);
    const art=document.createElement('span');art.className='category-symbol';
    art.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" class="desk-icon"><path d="'+symbols[i]+'"/></svg>';
    label.replaceChildren(art,copy,input);
  });
}
