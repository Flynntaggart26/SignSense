import {t} from '../ui/strings';
export type Equation={id:string;latex:string;spoken:string;element:HTMLElement};

export function mountEquationA11y(tts:{speak:(text:string)=>void;stop:()=>void}){
  let equations:Equation[]=[];

  const register=(id:string,latex:string,spoken:string,element:HTMLElement)=>{
    if(equations.some(e=>e.id===id))return;
    const eq:Equation={id,latex,spoken,element};
    equations.push(eq);
    if(!element.textContent?.trim()){
      element.setAttribute('aria-label',spoken);
    }
    element.setAttribute('role','button');
    element.tabIndex=0;
    element.classList.add('equation-a11y');
    element.addEventListener('click',()=>{
      tts.stop();
      tts.speak(spoken);
    });
    element.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        tts.stop();
        tts.speak(spoken);
      }
    });
  };

  const speak=(id:string)=>{
    const eq=equations.find(e=>e.id===id);
    if(!eq)return;
    tts.stop();
    tts.speak(eq.spoken);
  };

  const speakAll=()=>{
    if(!equations.length)return;
    tts.stop();
    const spoken=equations.map(e=>t(`Equation ${e.id}: ${e.spoken}`,`Denklem ${e.id}: ${e.spoken}`)).join(' ... ');
    tts.speak(spoken);
  };

  const list=()=>equations.map(e=>({id:e.id,latex:e.latex,spoken:e.spoken}));

  const clear=()=>{
    for(const eq of equations){
      eq.element.removeAttribute('aria-label');
      eq.element.removeAttribute('role');
      eq.element.tabIndex=-1;
      eq.element.classList.remove('equation-a11y');
      eq.element.replaceWith(eq.element.cloneNode(true));
    }
    equations=[];
  };

  return {register,speak,speakAll,list,clear};
}
