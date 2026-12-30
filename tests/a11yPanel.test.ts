import {describe,it,test,expect,vi,beforeEach,afterEach} from 'vitest';
import {mountA11yUi} from '../src/a11yPanel';
import {mountA11yManager} from '../src/a11y/index';
import {resetUiLangForTests} from '../src/ui/strings';

vi.mock('../src/ui/strings',()=>{
  let currentLang='en';
  let latestListener:((lang:string)=>void)|null=null;
  const t=(en:string,tr:string):string=>currentLang==='tr'?tr:en;
  return {
    getUiLang:()=>currentLang,
    setUiLang:(lang:string)=>{currentLang=lang==='tr'?'tr':'en';if(latestListener)latestListener(currentLang);},
    onUiLangChange:(listener:(lang:string)=>void)=>{latestListener=listener;return()=>{if(latestListener===listener)latestListener=null;};},
    t,
    languageLabel:()=>'',
    isTurkish:()=>currentLang==='tr',
    resetUiLangForTests:()=>{currentLang='en';},
  };
});

vi.mock('../src/a11y/index',()=>{
  const tts={
    supported:vi.fn(()=>false),
    getVoices:vi.fn(()=>[]),
    subscribe:vi.fn(()=>()=>{}),
    speak:vi.fn(),pause:vi.fn(),resume:vi.fn(),stop:vi.fn(),
    selectVoice:vi.fn(),prepareVoice:vi.fn(()=>Promise.resolve(true)),selectedVoice:vi.fn(()=>''),
  };
  const voice={supported:false,start:vi.fn(),stop:vi.fn(),active:vi.fn(()=>false)};
  const pdf={readCurrent:vi.fn(),readAll:vi.fn(),stop:vi.fn(),getPageCount:vi.fn(()=>0),setSpeak:vi.fn()};
  const autoRead={enabled:vi.fn(()=>false),set:vi.fn()};
  const manager={tts,voice,pdf,autoRead,startVoice:vi.fn(),stopVoice:vi.fn(),destroy:vi.fn()};
  return {mountA11yManager:vi.fn(()=>manager),setA11y:vi.fn(),getA11y:vi.fn(()=>manager)};
});

const manager=()=>vi.mocked(mountA11yManager).mock.results[0]?.value;

const fixture=()=>{
  document.body.innerHTML='<div id="app"><div class="sidebar"></div></div>';
  document.documentElement.lang='en';
};

beforeEach(()=>{
  resetUiLangForTests();
  fixture();
});
afterEach(()=>{
  document.body.innerHTML='';
  document.documentElement.lang='en';
});

test('mounts the accessibility panel hidden with English labels',()=>{
  const app=document.getElementById('app')!;
  mountA11yUi(app);
  const panel=document.getElementById('a11y-panel')!;
  expect(panel.hidden).toBe(true);
  expect(document.getElementById('a11y-title')!.textContent).toBe('Accessibility');
  expect(app.querySelector<HTMLElement>('.access-open')!.textContent).toBe('Accessibility');
  expect((document.getElementById('a11y-voice-commands') as HTMLInputElement).disabled).toBe(true);
  expect((document.getElementById('a11y-voice-select') as HTMLSelectElement).disabled).toBe(true);
  expect(document.getElementById('a11y-status')!.textContent).toContain('not supported');
});

test('opens and closes the accessibility panel',()=>{
  const app=document.getElementById('app')!;
  mountA11yUi(app);
  const open=app.querySelector<HTMLElement>('.access-open')!;
  const panel=document.getElementById('a11y-panel')!;
  open.click();
  expect(panel.hidden).toBe(false);
  expect(open.getAttribute('aria-expanded')).toBe('true');
  open.click();
  expect(panel.hidden).toBe(true);
  expect(open.getAttribute('aria-expanded')).toBe('false');
});

test('switches the interface language to Turkish and relabels the panel',()=>{
  const app=document.getElementById('app')!;
  mountA11yUi(app);
  const select=document.getElementById('a11y-ui-lang') as HTMLSelectElement;
  select.value='tr';
  select.dispatchEvent(new Event('change'));
  expect(document.getElementById('a11y-title')!.textContent).toBe('Eri\u015f' + 'ilebilirlik');
  expect(document.documentElement.lang).toBe('tr');
  expect(document.getElementById('a11y-voice-commands-label')!.textContent).toBe('Sesli komutlar');
});

test('read-pdf announces status and calls pdf.readCurrent',()=>{
  const app=document.getElementById('app')!;
  mountA11yUi(app);
  const mgr=manager();
  document.getElementById('a11y-read-pdf')!.click();
  expect(mgr.pdf.readCurrent).toHaveBeenCalled();
  expect(document.getElementById('a11y-status')!.textContent).toBe('No PDF text to read.');
});

test('pause resume and stop forward to tts and pdf',()=>{
  const app=document.getElementById('app')!;
  mountA11yUi(app);
  const mgr=manager();
  document.getElementById('a11y-pause').click();
  expect(mgr.tts.pause).toHaveBeenCalled();
  document.getElementById('a11y-resume').click();
  expect(mgr.tts.resume).toHaveBeenCalled();
  document.getElementById('a11y-stop').click();
  expect(mgr.tts.stop).toHaveBeenCalled();
  expect(mgr.pdf.stop).toHaveBeenCalled();
});
