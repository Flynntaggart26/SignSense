import {getA11y} from './a11y/index';
import type {TtsHandle,TtsVoice} from './a11y/tts';
import {t,languageLabel,onUiLangChange} from './ui/strings';

// Read aloud uses the shared on-device voice center (system + neural voices).
// Cloud system voices are never listed or spoken.
export function mountReadAloud(app: HTMLElement) {
  const reader=app.querySelector<HTMLElement>('#reader')!;
  const open=document.createElement('button');
  open.id='read-aloud';
  open.innerHTML='<svg aria-hidden="true" class="desk-icon" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg><span id="read-aloud-label">Read aloud</span>';
  open.setAttribute('aria-expanded','false');
  open.setAttribute('aria-controls','narration');
  // New design: use summary-actions or sidebar as fallback
  const tools = app.querySelector('.summary-actions') ?? app.querySelector('.sidebar') ?? app.querySelector('.workspace-tools') ?? app.querySelector('.actions');
  if (tools) tools.prepend(open); else reader.before(open);
  const panel=document.createElement('section');
  panel.id='narration';panel.hidden=true;panel.setAttribute('aria-label','Read aloud');
  panel.innerHTML=`
    <label><span id="voice-list-label">On-device voice</span><select id="voice-list"></select></label>
    <label><span id="voice-range-label">Read</span><select id="voice-range"><option value="rest">From selection</option><option value="one">Selected passage</option><option value="all">Entire text</option></select></label>
    <label><span id="voice-speed-label">Speed</span><select id="voice-speed">${[0.6,0.8,1,1.2,1.5,2].map(n=>'<option '+(n===1?'selected':'')+'>'+n+'×</option>').join('')}</select></label>
    <button id="voice-play">Listen</button><button id="voice-pause" disabled>Pause</button>
    <button id="voice-stop" disabled>Stop reading</button><p role="status"></p>`;
  reader.before(panel);
  const [voices,scope,speed]=panel.querySelectorAll('select');
  const [play,pause,end]=panel.querySelectorAll('button');
  const status=panel.querySelector('p')!;
  const a11y=getA11y();
  const tts=a11y?.tts;
  let options:TtsVoice[]=[];
  let selectedKey='';
  let activeHandle:TtsHandle|undefined;
  let active:HTMLElement|undefined;
  let speaking=false;
  let paused=false;
  let runToken=0;

  const applyLabels=()=>{
    open.querySelector('#read-aloud-label')!.textContent=t('Read aloud','Sesli oku');
    panel.setAttribute('aria-label',t('Read aloud','Sesli oku'));
    panel.querySelector('#voice-list-label')!.textContent=t('On-device voice','Cihazdaki ses');
    panel.querySelector('#voice-range-label')!.textContent=t('Read','Oku');
    panel.querySelector('#voice-speed-label')!.textContent=t('Speed','Hız');
    const range=scope as HTMLSelectElement;
    range.options[0].textContent=t('From selection','Seçimden itibaren');
    range.options[1].textContent=t('Selected passage','Seçili pasaj');
    range.options[2].textContent=t('Entire text','Tüm metin');
    play.textContent=t('Listen','Dinle');
    pause.textContent=paused?t('Resume','Devam'):t('Pause','Duraklat');
    end.textContent=t('Stop reading','Okumayı durdur');
    panel.lang=t('en','tr');
  };

  function stop(message=''){
    const handle=activeHandle;
    activeHandle=undefined;
    runToken++;
    speaking=false;
    if(handle)handle.cancel();
    active?.classList.remove('narrating');active=undefined;
    paused=false;pause.textContent=t('Pause','Duraklat');pause.disabled=end.disabled=true;
    play.disabled=!options.length;voices.disabled=!options.length;scope.disabled=speed.disabled=false;
    status.textContent=message;
  }

  function defaultKey(all:TtsVoice[]){
    const system=all.filter(v=>v.kind==='system'&&v.local);
    return (system.find(v=>/natural|neural/i.test(v.label))
      ??system.find(v=>/zira/i.test(v.label))
      ??system[0]
      ??all.find(v=>v.kind==='neural'))?.name??'';
  }

  function refresh(){
    if(speaking)return;
    const previous=selectedKey||voices.value;
    const all=tts?.getVoices()??[];
    options=all;
    const system=all.filter(v=>v.kind==='system'&&v.local);
    const neural=all.filter(v=>v.kind==='neural');
    const groups:HTMLOptGroupElement[]=[];
    if(system.length){
      const group=document.createElement('optgroup');
      group.label=t('Browser voices','Tarayıcı sesleri');
      for(const v of system){
        const option=new Option(`${v.label} · ${v.lang}`,v.name);
        group.append(option);
      }
      groups.push(group);
    }
    const neuralGroups=new Map<string,HTMLOptGroupElement>();
    for(const v of neural){
      const language=languageLabel(v.lang);
      let group=neuralGroups.get(language);
      if(!group){
        group=document.createElement('optgroup');
        group.label=t(`${language} neural voices`,`${language} nöral sesler`);
        neuralGroups.set(language,group);groups.push(group);
      }
      const stateText=v.ready?t('ready','hazır'):t(`~${v.sizeMB} MB download`,`~${v.sizeMB} MB indirilir`);
      group.append(new Option(`${v.label} — ${stateText}`,v.name));
    }
    voices.replaceChildren(...groups);
    const next=all.some(v=>v.name===previous)?previous:defaultKey(all);
    voices.value=next;
    selectedKey=next;
    voices.disabled=!next;
    play.disabled=!next;
    if(!next){
      status.textContent=t('No local voice available. Enable a system voice or try a browser with on-device speech.','Yerel ses yok. Bir sistem sesi etkinleştirin ya da cihaz üstü konuşma destekleyen bir tarayıcı deneyin.');
    }else if(!speaking){
      status.textContent=t('Only on-device voices are used.','Yalnız cihazdaki sesler kullanılır.');
    }
  }

  const unsubscribe=tts?.subscribe(event=>{
    if(event.type==='catalog'){refresh();return;}
    if(event.type==='progress'){
      if(event.stage==='ready'){refresh();return;}
      if(activeHandle&&event.owner===activeHandle.id){
        if(event.stage==='downloading')status.textContent=t(`Downloading ${event.voiceName}… ${event.percent??0}%`,`${event.voiceName} indiriliyor… %${event.percent??0}`);
        else if(event.stage==='loading')status.textContent=t(`Loading ${event.voiceName}…`,`${event.voiceName} yükleniyor…`);
        else if(event.stage==='synthesizing')status.textContent=t(`${event.voiceName} is preparing speech…`,`${event.voiceName} konuşmayı hazırlıyor…`);
        else if(event.stage==='playing')status.textContent=t(`Speaking with ${event.voiceName}.`,`${event.voiceName} ile konuşuyor.`);
      }else if(!speaking&&event.voiceKey===selectedKey&&(event.stage==='downloading'||event.stage==='loading')){
        status.textContent=event.stage==='downloading'
          ?t(`Downloading ${event.voiceName}… ${event.percent??0}%`,`${event.voiceName} indiriliyor… %${event.percent??0}`)
          :t(`Loading ${event.voiceName}…`,`${event.voiceName} yükleniyor…`);
      }
      return;
    }
    if(event.type==='notice'&&activeHandle&&event.owner===activeHandle.id){
      status.textContent=event.message;
    }
  });

  open.onclick=()=>{
    panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden)stop();else refresh();
  };
  window.speechSynthesis?.addEventListener('voiceschanged',refresh);
  onUiLangChange(()=>{applyLabels();refresh();});
  applyLabels();

  voices.onchange=()=>{
    selectedKey=voices.value;
    if(!tts)return;
    const selected=options.find(v=>v.name===selectedKey);
    if(selected?.kind==='neural'&&!selected.ready){
      void tts.prepareVoice(selectedKey).then(ok=>{
        if(selectedKey===voices.value&&ok)refresh();
      });
    }
  };

  play.onclick=()=>{
    if(!tts)return;
    const voiceKey=voices.value;
    const voice=options.find(v=>v.name===voiceKey);
    if(!voice)return;
    selectedKey=voiceKey;
    const passages=Array.from(reader.querySelectorAll<HTMLElement>('[data-passage]'));
    const at=Math.max(0,passages.findIndex(p=>p.getAttribute('aria-current')==='true'));
    const items=scope.value==='one'?passages.slice(at,at+1):passages.slice(scope.value==='all'?0:at);
    let index=0,part='';
    const token=++runToken;
    speaking=true;paused=false;
    play.disabled=voices.disabled=scope.disabled=speed.disabled=true;
    pause.disabled=end.disabled=false;
    pause.textContent=t('Pause','Duraklat');
    const next=()=>{
      if(token!==runToken||!speaking)return;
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
      if(!part){stop(index&&speaking?t('Finished reading.','Okuma tamamlandı.'):t('No readable text here. Try pasting text.','Burada okunacak metin yok. Metin yapıştırmayı deneyin.'));return}
      // Short utterances keep long passages responsive to pause and cancellation.
      let cut=Math.min(180,part.length);
      if(part.length>cut && part.lastIndexOf(' ',cut)>60)cut=part.lastIndexOf(' ',cut);
      const chunk=part.slice(0,cut);
      part=part.slice(cut).trimStart();
      status.textContent=t('Reading with ','Şununla okunuyor: ')+voice.label;
      const handle=tts.speakScoped(voiceKey,chunk,{
        rate:parseFloat(speed.value),
        onEnd:()=>{if(token===runToken&&speaking)next();},
      });
      if(token===runToken)activeHandle=handle;
      else handle.cancel();
    };
    next();
  };

  pause.onclick=()=>{
    if(!tts||!speaking)return;
    if(tts.state()==='paused'){
      tts.resume();paused=false;pause.textContent=t('Pause','Duraklat');
      status.textContent=t('Reading','Okunuyor');
    }else{
      tts.pause();paused=true;pause.textContent=t('Resume','Devam');
      status.textContent=t('Paused','Duraklatıldı');
    }
  };
  end.onclick=()=>stop(t('Reading stopped.','Okuma durduruldu.'));
  const leave=()=>{if(speaking)stop(t('Reading stopped.','Okuma durduruldu.'));};
  reader.addEventListener('passagechange',()=>{
    if(active && active.getAttribute('aria-current')!=='true')leave();
  });
  new MutationObserver(()=>{
    if(reader.hidden||app.dataset.desk!=='study'||(active&&!reader.contains(active)))leave();
  }).observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-desk']});
  app.querySelector('#demo-start')?.addEventListener('click',leave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
  window.addEventListener('pagehide',leave);
  window.addEventListener('pagehide',()=>unsubscribe?.());
}
