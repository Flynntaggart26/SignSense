// Keep the document on the device, even when the system advertises online voices.
export function mountReadAloud(app: HTMLElement) {
  const reader=app.querySelector<HTMLElement>('#reader')!;
  const open=document.createElement('button');
  open.id='read-aloud';
  open.innerHTML='<svg aria-hidden="true" class="desk-icon" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>Read aloud';
  open.setAttribute('aria-expanded','false');
  open.setAttribute('aria-controls','narration');
  app.querySelector('.workspace-tools')!.prepend(open);
  const panel=document.createElement('section');
  panel.id='narration';panel.hidden=true;panel.setAttribute('aria-label','Read aloud');
  panel.innerHTML=`
    <label>On-device voice<select id="voice-list"></select></label>
    <label>Read<select id="voice-range"><option value="rest">From selection</option><option value="one">Selected passage</option><option value="all">Entire text</option></select></label>
    <label>Speed<select id="voice-speed">${[0.6,0.8,1,1.2,1.5,2].map(n=>'<option '+(n===1?'selected':'')+'>'+n+'×</option>').join('')}</select></label>
    <button id="voice-play">Listen</button><button id="voice-pause" disabled>Pause</button>
    <button id="voice-stop" disabled>Stop reading</button><p role="status"></p>`;
  reader.before(panel);
  const [voices,scope,speed]=panel.querySelectorAll('select');
  const [play,pause,end]=panel.querySelectorAll('button');
  const status=panel.querySelector('p')!;
  const synth=window.speechSynthesis;
  let local:SpeechSynthesisVoice[]=[], current:SpeechSynthesisUtterance|undefined;
  let paused=false,active:HTMLElement|undefined;
  function stop(message=''){
    const speaking=!!current;
    current=undefined;
    if(speaking){synth.cancel();if(paused)synth.resume()}
    active?.classList.remove('narrating');active=undefined;
    paused=false;pause.textContent='Pause';pause.disabled=end.disabled=true;
    play.disabled=!local.length;voices.disabled=!local.length;scope.disabled=speed.disabled=false;
    status.textContent=message;
  }
  function refresh(){
    if(current)return;
    const previous=local[voices.selectedIndex];
    local=(synth?.getVoices()??[]).filter(v=>v.localService===true);
    voices.replaceChildren(...local.map((v,i)=>new Option(v.name.replace(/ - .+$/,'')+' · '+v.lang,String(i))));
    if(!previous){
      const neural=local.findIndex(v=>/natural|neural/i.test(v.name));
      const zira=local.findIndex(v=>/zira/i.test(v.name));
      if(neural>=0||zira>=0)voices.selectedIndex=neural>=0?neural:zira;
    }
    if(previous){
      const found=local.findIndex(v=>v.voiceURI===previous.voiceURI && v.lang===previous.lang && v.name===previous.name);
      if(found>=0)voices.selectedIndex=found;
    }
    stop(local.length?'Only installed voices are used.':'No local voice available. Enable a system voice or try a browser with on-device speech.');
  }
  open.onclick=()=>{
    panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden)stop();else refresh();
  };
  synth?.addEventListener('voiceschanged',refresh);
  play.onclick=()=>{
    const voice=local[Number(voices.value)];
    if(!voice?.localService)return;
    const passages=Array.from(reader.querySelectorAll<HTMLElement>('[data-passage]'));
    const at=Math.max(0,passages.findIndex(p=>p.getAttribute('aria-current')==='true'));
    const items=scope.value==='one'?passages.slice(at,at+1):passages.slice(scope.value==='all'?0:at);
    let index=0,part='';
    const next=()=>{
      while(!part && index<items.length){
        active?.classList.remove('narrating');
        active=items[index++];
        if(active.dataset.scan==='true')continue;
        part=active.textContent?.trim()??'';
        if(part){
          active.classList.add('narrating');
          reader.dispatchEvent(new CustomEvent('narrate-passage',{detail:active.dataset.passage}));
        }
      }
      if(!part){stop(index && current?'Finished reading.':'No readable text here. Try pasting text.');return}
      // Short utterances keep long passages responsive to pause and cancellation.
      let cut=Math.min(180,part.length);
      if(part.length>cut && part.lastIndexOf(' ',cut)>60)cut=part.lastIndexOf(' ',cut);
      const utterance=new SpeechSynthesisUtterance(part.slice(0,cut));
      part=part.slice(cut).trimStart();
      utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=parseFloat(speed.value);
      utterance.onend=()=>{if(current===utterance)next()};
      utterance.onerror=()=>{if(current===utterance)stop('Playback unavailable. Choose another installed voice.')};
      current=utterance;
      play.disabled=voices.disabled=scope.disabled=speed.disabled=true;
      pause.disabled=end.disabled=false;status.textContent='Reading with '+voice.name;
      try{synth.speak(utterance)}catch{stop('Unable to start this voice.')}
    };
    next();
  };
  pause.onclick=()=>{
    if(!current)return;
    if(paused)synth.resume();else synth.pause();
    paused=!paused;pause.textContent=paused?'Resume':'Pause';status.textContent=paused?'Paused':'Reading';
  };
  end.onclick=()=>stop('Reading stopped.');
  const leave=()=>{if(current)stop('Reading stopped.')};
  reader.addEventListener('passagechange',()=>{
    if(active && active.getAttribute('aria-current')!=='true')leave();
  });
  new MutationObserver(()=>{
    if(reader.hidden||app.dataset.desk!=='study'||(active&&!reader.contains(active)))leave();
  }).observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-desk']});
  app.querySelector('#demo-start')?.addEventListener('click',leave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
  window.addEventListener('pagehide',leave);
}
