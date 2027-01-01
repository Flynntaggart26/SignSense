import {mountA11yManager,getA11y,setA11y} from './a11y/index';
import {getUiLang,setUiLang,onUiLangChange,t,languageLabel} from './ui/strings';
import {isResumeEnabled,setResumeEnabled} from './reading-position';

export function mountA11yUi(app:HTMLElement){
const q=<T extends HTMLElement>(s:string)=>app.querySelector<T>(s)!;
const clickControl=(studySelector:string,graphSelector:string)=>{
  const selector=app.dataset.mode==='GRAPH_MODE'?graphSelector:studySelector;
  const b=q<HTMLButtonElement>(selector);if(b&&!b.disabled)b.click();
};
const a11y=mountA11yManager(app,{
  onNext:()=>clickControl('#next','#graph-next'),
  onBack:()=>clickControl('#back','#graph-prev'),
  onPause:()=>getA11y()?.tts.pause(),
  onResume:()=>getA11y()?.tts.resume(),
  onTranscript:()=>getA11y()?.pdf.readCurrent(),
});
setA11y(a11y);
let a11yOpen=app.querySelector<HTMLButtonElement>('.access-open');
if(!a11yOpen){
  a11yOpen=document.createElement('button');
  a11yOpen.type='button';a11yOpen.className='access-open';
  a11yOpen.textContent=t('Accessibility','Erişilebilirlik');
  const sidebar=app.querySelector<HTMLElement>('.sidebar');
  if(sidebar)sidebar.append(a11yOpen);else app.append(a11yOpen);
}
a11yOpen.setAttribute('aria-controls','a11y-panel');a11yOpen.setAttribute('aria-expanded','false');
const a11yPanel=document.createElement('section');
a11yPanel.id='a11y-panel';a11yPanel.className='a11y-panel';a11yPanel.hidden=true;
a11yPanel.setAttribute('aria-labelledby','a11y-title');
a11yPanel.innerHTML=`
<h2 id="a11y-title" tabindex="-1">${t('Accessibility','Erişilebilirlik')}</h2>
<label class="a11y-field"><span id="a11y-ui-lang-label">${t('Language','Dil')}</span> <select id="a11y-ui-lang"><option value="en">English</option><option value="tr">Türkçe</option></select></label>
<label class="a11y-check"><input id="a11y-voice-commands" type="checkbox"> <span id="a11y-voice-commands-label">${t('Voice commands','Sesli komutlar')}</span></label>
<label class="a11y-check"><input id="a11y-auto-read" type="checkbox"> <span id="a11y-auto-read-label">${t('Read PDF automatically when opened','PDF açılınca otomatik oku')}</span></label>
<label class="a11y-check"><input id="a11y-resume-pos" type="checkbox"> <span id="a11y-resume-pos-label">${t('Resume where I left off','Kaldığım yerden devam et')}</span></label>
<label class="a11y-field"><span id="a11y-voice-select-label">${t('Voice library','Ses kütüphanesi')}</span> <select id="a11y-voice-select" aria-describedby="a11y-voice-note"></select></label>
<p id="a11y-voice-note" class="a11y-hint">${t('Neural voices run on your device. Voices that need downloading are fetched once on first selection and cached in this browser.','Nöral sesler cihazınızda üretilir. İndirilecek sesler ilk seçimde bir kez indirilir ve bu tarayıcıda saklanır.')}</p>
<div class="a11y-row"><button type="button" id="a11y-read-pdf">${t('Read PDF page','PDF sayfasını oku')}</button><button type="button" id="a11y-read-all-pdf">${t('Read all','Tümünü oku')}</button></div>
<div class="a11y-row"><button type="button" id="a11y-pause">${t('Pause','Duraklat')}</button><button type="button" id="a11y-resume">${t('Resume','Devam')}</button><button type="button" id="a11y-stop">${t('Stop','Durdur')}</button></div>
<p id="a11y-status" class="a11y-status" role="status" aria-live="polite"></p>
`;
app.append(a11yPanel);
const a11yStatus=a11yPanel.querySelector<HTMLElement>('#a11y-status')!;
const a11yUiLang=a11yPanel.querySelector<HTMLSelectElement>('#a11y-ui-lang')!;
a11yUiLang.value=getUiLang();
const applyUiLabels=()=>{
  a11yOpen.textContent=t('Accessibility','Erişilebilirlik');
  a11yPanel.lang=getUiLang();
  a11yPanel.querySelector('#a11y-title')!.textContent=t('Accessibility','Erişilebilirlik');
  a11yPanel.querySelector('#a11y-ui-lang-label')!.textContent=t('Language','Dil');
  a11yPanel.querySelector('#a11y-voice-commands-label')!.textContent=t('Voice commands','Sesli komutlar');
  a11yPanel.querySelector('#a11y-auto-read-label')!.textContent=t('Read PDF automatically when opened','PDF açılınca otomatik oku');
  a11yPanel.querySelector('#a11y-resume-pos-label')!.textContent=t('Resume where I left off','Kaldığım yerden devam et');
  a11yPanel.querySelector('#a11y-voice-select-label')!.textContent=t('Voice library','Ses kütüphanesi');
  a11yPanel.querySelector('#a11y-voice-note')!.textContent=t('Neural voices run on your device. Voices that need downloading are fetched once on first selection and cached in this browser.','Nöral sesler cihazınızda üretilir. İndirilecek sesler ilk seçimde bir kez indirilir ve bu tarayıcıda saklanır.');
  a11yPanel.querySelector('#a11y-read-pdf')!.textContent=t('Read PDF page','PDF sayfasını oku');
  a11yPanel.querySelector('#a11y-read-all-pdf')!.textContent=t('Read all','Tümünü oku');
  a11yPanel.querySelector('#a11y-pause')!.textContent=t('Pause','Duraklat');
  a11yPanel.querySelector('#a11y-resume')!.textContent=t('Resume','Devam');
  a11yPanel.querySelector('#a11y-stop')!.textContent=t('Stop','Durdur');
  a11yUiLang.value=getUiLang();
  document.documentElement.lang=getUiLang();
  document.title=t('SignSense - Study','SignSense - Çalışma');
  if(!a11y.voice.supported)a11yStatus.textContent=t('Voice commands are not supported in this browser.','Sesli komutlar bu tarayıcıda desteklenmiyor.');
};
applyUiLabels();
const closeA11y=()=>{
  if(a11yPanel.hidden)return;
  a11yPanel.hidden=true;a11yOpen.setAttribute('aria-expanded','false');a11yOpen.focus({preventScroll:true});
};
a11yOpen.addEventListener('click',()=>{
  a11yPanel.hidden=!a11yPanel.hidden;
  a11yOpen.setAttribute('aria-expanded',String(!a11yPanel.hidden));
  if(!a11yPanel.hidden){
    a11yPanel.scrollIntoView?.({block:'nearest'});
    a11yPanel.querySelector<HTMLElement>('#a11y-title')?.focus({preventScroll:true});
  }
});
a11yPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeA11y();}});
const voiceChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-voice-commands')!;
if(!a11y.voice.supported){
  voiceChk.disabled=true;
  a11yStatus.textContent=t('Voice commands are not supported in this browser.','Sesli komutlar bu tarayıcıda desteklenmiyor.');
}
const stopVoiceCommands=(message?:string)=>{
  if(!a11y.voice.active()&&!voiceChk.checked)return;
  a11y.stopVoice();
  voiceChk.checked=false;
  if(message)a11yStatus.textContent=message;
};
voiceChk.onchange=()=>{
  if(voiceChk.checked){
    a11y.startVoice();
    if(a11y.voice.active())a11yStatus.textContent=t('Listening for voice commands.','Sesli komutlar dinleniyor.');
    else{voiceChk.checked=false;a11yStatus.textContent=t('Voice commands could not start.','Sesli komutlar başlatılamadı.');}
  }else{
    a11y.stopVoice();
    a11yStatus.textContent=t('Voice commands stopped.','Sesli komutlar durduruldu.');
  }
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoiceCommands(t('Voice commands stopped because the tab was hidden.','Sesli komutlar sekme gizlenince durduruldu.'))});
window.addEventListener('blur',()=>stopVoiceCommands(t('Voice commands stopped because focus was lost.','Sesli komutlar odak kaybedilince durduruldu.')));
new MutationObserver(()=>{if(app.dataset.mode==='GRAPH_MODE')stopVoiceCommands(t('Voice commands stopped when switching to graph mode.','Sesli komutlar grafik moduna geçince durduruldu.'))}).observe(app,{attributes:true,attributeFilter:['data-mode']});
const autoReadChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-auto-read')!;
autoReadChk.checked=a11y.autoRead.enabled();
autoReadChk.onchange=()=>{
  a11y.autoRead.set(autoReadChk.checked);
  a11yStatus.textContent=autoReadChk.checked
    ?t('The first page will be read automatically when a PDF opens.','PDF açıldığında ilk sayfa otomatik okunacak.')
    :t('Automatic reading turned off.','Otomatik okuma kapatıldı.');
};
const resumeChk=a11yPanel.querySelector<HTMLInputElement>('#a11y-resume-pos')!;
resumeChk.checked=isResumeEnabled();
resumeChk.onchange=()=>{
  setResumeEnabled(resumeChk.checked);
  a11yStatus.textContent=resumeChk.checked
    ?t('Resume where I left off is on.','Kaldığım yerden devam et açık.')
    :t('Resume where I left off is off.','Kaldığım yerden devam et kapalı.');
};
const voiceSel=a11yPanel.querySelector<HTMLSelectElement>('#a11y-voice-select')!;
const refreshVoices=()=>{
  const previous=voiceSel.value;
  const voices=a11y.tts.getVoices();
  const groups:HTMLElement[]=[];
  const neural=voices.filter(v=>v.kind==='neural');
  const neuralGroups=new Map<string,HTMLOptGroupElement>();
  for(const v of neural){
    const language=languageLabel(v.lang);
    let group=neuralGroups.get(language);
    if(!group){
      group=document.createElement('optgroup');group.label=t(`${language} neural voices`,`${language} nöral sesler`);
      neuralGroups.set(language,group);groups.push(group);
    }
    const o=document.createElement('option');o.value=v.name;
    const stateText=v.ready?t('ready','hazır'):t(`~${v.sizeMB} MB download on first use`,`ilk kullanımda ~${v.sizeMB} MB indirilir`);
    o.textContent=t(`${v.label} — neural (${stateText})`,`${v.label} — nöral (${stateText})`);
    group.append(o);
  }
  const system=voices.filter(v=>v.kind==='system');
  if(system.length){
    const group=document.createElement('optgroup');group.label=t('Browser voices','Tarayıcı sesleri');
    for(const v of system){
      const o=document.createElement('option');o.value=v.name;o.textContent=`${v.label}${v.local?t(' (local)',' (yerel)'):''} [${v.lang}]`;group.append(o);
    }
    groups.push(group);
  }
  voiceSel.replaceChildren(...groups);
  if(previous&&voices.some(v=>v.name===previous))voiceSel.value=previous;
  else if(voices.length)voiceSel.value=voices[0].name;
  else voiceSel.value='';
  voiceSel.disabled=!voices.length;
};
let progressKey='',progressStep=-1;
const announceProgress=(key:string,percent:number|undefined,text:(value?:number)=>string)=>{
  if(percent===undefined){
    if(progressKey!==key||progressStep!==-1){progressKey=key;progressStep=-1;a11yStatus.textContent=text();}
    return;
  }
  const step=Math.floor(Math.max(0,Math.min(100,percent))/10);
  if(progressKey!==key||step!==progressStep){
    progressKey=key;progressStep=step;
    a11yStatus.textContent=text(step*10);
  }
};
a11y.tts.subscribe(event=>{
  if(event.type==='catalog'){refreshVoices();return;}
  if(event.type==='notice'){progressKey='';progressStep=-1;a11yStatus.textContent=event.message;return;}
  if(event.type==='done'){progressKey='';progressStep=-1;a11yStatus.textContent=t('Reading finished.','Okuma tamamlandı.');return;}
  if(event.type==='cancel'){progressKey='';progressStep=-1;return;}
  if(event.type!=='progress')return;
  if(event.stage==='downloading'){
    announceProgress(`downloading:${event.voiceId}`,event.percent,value=>t(`${event.voiceName} downloading… %${value??0}`,`${event.voiceName} indiriliyor… %${value??0}`));
  }else if(event.stage==='loading'){
    announceProgress(`loading:${event.voiceId}`,event.percent,value=>value===undefined?t(`${event.voiceName} loading…`,`${event.voiceName} yükleniyor…`):t(`${event.voiceName} loading… %${value}`,`${event.voiceName} yükleniyor… %${value}`));
  }else if(event.stage==='synthesizing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=t(`${event.voiceName} is preparing speech…`,`${event.voiceName} seslendiriyor…`)+(event.chunks&&event.chunks>1?` (${event.chunk}/${event.chunks})`:'');
  }else if(event.stage==='playing'){
    progressKey='';progressStep=-1;
    a11yStatus.textContent=t(`${event.voiceName} is reading…`,`${event.voiceName} okuyor…`);
  }else if(event.stage==='ready'){
    refreshVoices();
  }
});
if(a11y.tts.supported()){
  refreshVoices();
  const synth=(window as any).speechSynthesis;
  synth?.addEventListener?.('voiceschanged',refreshVoices);
}else{
  voiceSel.disabled=true;
  a11yStatus.textContent=t('Speech reading is not supported in this browser.','Bu tarayıcıda sesli okuma desteği yok.');
}
voiceSel.onchange=()=>{
  const selected=voiceSel.value;
  a11y.tts.selectVoice(selected);
  const voice=a11y.tts.getVoices().find(v=>v.name===selected);
  if(!voice)return;
  // When a Turkish voice is selected, switch UI to Turkish; English voice → English.
  if(voice.lang.startsWith('tr'))setUiLang('tr');else if(voice.lang.startsWith('en'))setUiLang('en');
  if(voice.kind==='neural'){
    if(voice.ready){a11yStatus.textContent=t(`${voice.label} selected (neural voice).`,`${voice.label} seçildi (nöral ses).`);}
    else{
      a11yStatus.textContent=t(`${voice.label} is downloading…`,`${voice.label} indiriliyor…`);
      void a11y.tts.prepareVoice(selected).then(ok=>{
        refreshVoices();
        if(ok&&voiceSel.value===selected)a11yStatus.textContent=t(`${voice.label} downloaded and ready.`,`${voice.label} indirildi ve hazır.`);
      });
    }
  }else{
    a11yStatus.textContent=t(`${voice.label} selected.`,`${voice.label} seçildi.`);
  }
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-pdf')!.onclick=()=>{
  a11y.pdf.readCurrent();
  a11yStatus.textContent=a11y.pdf.getPageCount()?t('Reading the current PDF page.','Geçerli PDF sayfası okunuyor.'):t('No PDF text to read.','Okunacak PDF metni yok.');
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-read-all-pdf')!.onclick=()=>{
  a11y.pdf.readAll();
  a11yStatus.textContent=a11y.pdf.getPageCount()?t(`${a11y.pdf.getPageCount()} pages are being read.`,`${a11y.pdf.getPageCount()} sayfa okunuyor.`):t('No PDF text to read.','Okunacak PDF metni yok.');
};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-pause')!.onclick=()=>{a11y.tts.pause();a11yStatus.textContent=t('Reading paused.','Okuma duraklatıldı.');};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-resume')!.onclick=()=>{a11y.tts.resume();a11yStatus.textContent=t('Reading resumed.','Okuma sürdürülüyor.');};
a11yPanel.querySelector<HTMLButtonElement>('#a11y-stop')!.onclick=()=>{a11y.tts.stop();a11y.pdf.stop();a11yStatus.textContent=t('Reading stopped.','Okuma durduruldu.');};
a11yUiLang.onchange=()=>{
  const nextLang=a11yUiLang.value==='tr'?'tr':'en';
  setUiLang(nextLang);
  applyUiLabels();
  refreshVoices();
  // When UI language changes, pick a matching voice (Turkish → Fahrettin, English → Bryce).
  const voices=a11y.tts.getVoices();
  const match=voices.find(v=>v.lang.startsWith(nextLang)&&v.kind==='neural');
  if(match){
    voiceSel.value=match.name;
    a11y.tts.selectVoice(match.name);
  }
  a11yStatus.textContent=nextLang==='tr'?t('Interface language set to Turkish.','Arayüz dili Türkçe olarak ayarlandı.'):t('Interface language set to English.','Arayüz dili İngilizce olarak ayarlandı.');
};
onUiLangChange(()=>{applyUiLabels();refreshVoices();document.documentElement.lang=getUiLang();});
window.addEventListener('signsense:a11y-change',()=>{
  autoReadChk.checked=a11y.autoRead.enabled();
  const selected=a11y.tts.selectedVoice();
  if(selected&&Array.from(voiceSel.options).some(option=>option.value===selected))voiceSel.value=selected;
});
return a11y;
}
