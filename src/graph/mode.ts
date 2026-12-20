export type Mode='READING_MODE'|'GRAPH_MODE';

export function installMode(root:HTMLElement):{get:()=>Mode,set:(mode:Mode)=>void,read:(action:()=>void)=>void} {
 root.dataset.mode='READING_MODE';
 const workspace=root.querySelector<HTMLElement>('.workspace');
 const topbar=root.querySelector<HTMLElement>('.topbar');
 if(!workspace||!topbar)throw new Error('Study workspace is unavailable');
 const button=document.createElement('button');
 button.type='button';button.id='graph-mode-toggle';button.dataset.action='graph-toggle';button.textContent='Graph exploration';button.setAttribute('aria-pressed','false');
 topbar.append(button);
 const modeStatus=document.createElement('span');modeStatus.id='mode-status';modeStatus.className='mode-status';modeStatus.setAttribute('role','status');topbar.append(modeStatus);
 const panel=document.createElement('section');panel.id='graph-panel';panel.hidden=true;panel.setAttribute('aria-label','Graph exploration');
 panel.innerHTML='<h2 tabindex="-1">Graph exploration</h2><p>Enter a function to explore its graph.</p>';
 workspace.insertAdjacentElement('afterend',panel);
 const priorFocus=()=>document.activeElement instanceof HTMLElement?document.activeElement:button;
 let returnFocus:HTMLElement=button;
 const get=():Mode=>root.dataset.mode==='GRAPH_MODE'?'GRAPH_MODE':'READING_MODE';
 const set=(mode:Mode)=>{
  if(mode===get())return;
  const preview = root.querySelector<HTMLButtonElement>('#tour-stop, #demo-stop');
  const teaching = root.querySelector<HTMLElement>('#sound-teach');
  if(root.dataset.collecting==='true'||(preview&&!preview.hidden)||(teaching&&!teaching.hidden)||root.querySelector('dialog[open]'))return;
  const soundState=root.querySelector<HTMLElement>('#sound-state')?.textContent?.trim();
  if(mode==='GRAPH_MODE'&&['Listening','Loading sound model','Waiting for first sound result'].includes(soundState??'')){modeStatus.textContent='Stop sound listening before opening graph exploration.';return}
  modeStatus.textContent='';
  if(mode==='GRAPH_MODE'){
   returnFocus=priorFocus();
   const video=root.querySelector<HTMLVideoElement>('video.lesson');if(video&&!video.paused)video.pause();
  }
  root.dataset.mode=mode;
  if(mode==='READING_MODE')delete root.dataset.switchMenu;
  const switchPanel=root.querySelector<HTMLElement>('.switch-panel');if(switchPanel){if(mode==='GRAPH_MODE')panel.prepend(switchPanel);else workspace.prepend(switchPanel);}
  workspace.hidden=mode==='GRAPH_MODE';workspace.inert=mode==='GRAPH_MODE';
  panel.hidden=mode!=='GRAPH_MODE';
  button.setAttribute('aria-pressed',String(mode==='GRAPH_MODE'));
  button.setAttribute('title',mode==='GRAPH_MODE'?'Return to reading':'Explore graphs with sound and vibration');
  if(mode==='GRAPH_MODE')panel.querySelector<HTMLElement>('h2')!.focus();else returnFocus.focus();
 };
 button.onclick=()=>set(get()==='READING_MODE'?'GRAPH_MODE':'READING_MODE');
 return {get,set,read:action=>{if(get()==='READING_MODE')action();}};
}
