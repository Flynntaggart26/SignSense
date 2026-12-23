import {describePlot} from './overview';
import {mountValueTable} from './valueTable';
import type {Curve,Plot} from './types';

const format=(n:number)=>Number(n.toFixed(3)).toFixed(3);
const labels={root:'Root',min:'Minimum',max:'Maximum',intersection:'Intersection'};

export function mountOverview(host:HTMLElement,stop:()=>void,jump:(x:number)=>void){
  host.innerHTML=`<button type="button" id="overview-open" aria-expanded="false"
    aria-controls="overview-body" disabled>Graph overview</button>
    <section id="overview-body" aria-labelledby="overview-heading" tabindex="-1" hidden>
      <h3 id="overview-heading">Graph overview</h3>
      <p>Approximate · Visible samples only</p>
      <p id="overview-count"></p><ol></ol><div class="overview-points"></div>
    </section>`;
  const toggle=host.querySelector('button')!;
  const body=host.querySelector('section')!;
  const updateValues=mountValueTable(body);
  function expand(open:boolean){
    if(open)stop();
    body.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    (open?body:toggle).focus();
  }
  toggle.onclick=()=>expand(body.hidden);
  host.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!body.hidden){e.preventDefault();expand(false)}
  });
  function update(plot:Plot,curve:Curve,hasG:boolean){
    const {runs,total,points}=describePlot(plot,curve);
    toggle.disabled=false;
    body.querySelector('#overview-count')!.textContent=curve+'(x) · '+(total?
      'Showing '+runs.length+' of '+total+' intervals':'No continuous samples in view');
    body.querySelector('ol')!.replaceChildren(...runs.map(run=>{
      const item=document.createElement('li');
      item.textContent=run.direction+' from '+format(run.from)+' to '+format(run.to);
      return item;
    }));
    body.querySelector('.overview-points')!.replaceChildren(...points.map(point=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=labels[point.kind]+' at x '+format(point.x);
      button.onclick=()=>jump(point.x);
      return button;
    }));
    updateValues(plot,hasG);
  }
  return {update};
}
