import {describe,it,test,expect,vi,beforeEach,afterEach} from 'vitest';
import {mountCameraPanel} from '../src/cameraPanel';
import {predict} from '../src/predict';
import {setUiLang,resetUiLangForTests} from '../src/ui/strings';

vi.mock('../src/camera',()=>({
  start:vi.fn(()=>({ready:Promise.resolve(),stop:vi.fn()})),
}));
vi.mock('../src/gesture',()=>({
  gate:vi.fn(()=>(_f:any)=>_f),
  features:vi.fn(()=>[]),
}));
vi.mock('../src/collect',()=>({
  csv:vi.fn(()=>''),
  trialCapture:vi.fn(()=>({observe:vi.fn(),begin:vi.fn(),cancel:vi.fn()})),
}));
vi.mock('../src/predict',()=>({
  canRunLive:vi.fn(()=>false),
  dispatchLive:vi.fn(()=>null),
  predict:vi.fn(),
}));
vi.mock('../src/replay',()=>({replay:vi.fn()}));
vi.mock('../src/tour',()=>({
  openTour:vi.fn(()=>({ready:Promise.resolve(true),dispatch:vi.fn(),close:vi.fn()})),
}));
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

const flush=()=>new Promise<void>(r=>setTimeout(r,0));

const fixture=()=>{
  document.body.innerHTML=`
    <div id="app">
      <div id="assist-controls"></div>
      <span id="demo-state" hidden></span>
      <button id="demo-start">Start demo</button>
      <button id="demo-stop" hidden>Stop demo</button>
      <nav><button class="tab">PDF</button><button class="tab">Cards</button></nav>
      <button id="back">Back</button><button id="next">Next</button><button id="flip">Flip</button><button id="mark">Mark</button>
    </div>`;
};

const mode={get:()=>'READING_MODE' as const,read:(action:()=>void)=>action()};

beforeEach(()=>{
  resetUiLangForTests();
  globalThis.fetch=vi.fn().mockRejectedValueOnce(new Error('no trained model'));
  fixture();
});
afterEach(()=>{
  document.body.innerHTML='';
});

test('mounts the camera panel with the correct initial control states',()=>{
  mountCameraPanel((_cmd:string)=>{},mode);
  const panel=document.querySelector<HTMLElement>('.camera-panel');
  expect(panel).not.toBeNull();
  expect(document.getElementById('camera-start')!.disabled).toBe(false);
  expect(document.getElementById('camera-stop')!.hidden).toBe(true);
  expect(document.getElementById('gesture-pause')!.disabled).toBe(true);
  expect((document.getElementById('dwell') as HTMLInputElement).disabled).toBe(true);
});

test('reports the model as missing and disables live controls when fetch fails',async()=>{
  mountCameraPanel((_cmd:string)=>{},mode);
  await flush();
  await flush();
  const live=document.getElementById('live-state')!;
  expect(live.textContent).toContain('Not yet active');
  // The missing-model path disables pause and dwell, but leaves start enabled
  // so the user can retry once a model exists.
  expect(document.getElementById('gesture-pause')!.disabled).toBe(true);
  expect((document.getElementById('dwell') as HTMLInputElement).disabled).toBe(true);
});

test('enables controls when a trained model loads',async()=>{
  globalThis.fetch=vi.fn().mockResolvedValueOnce({ok:true,json:async()=>({weights:new Float32Array(63)})});
  mountCameraPanel((_cmd:string)=>{},mode);
  await flush();
  await flush();
  const live=document.getElementById('live-state')!;
  expect(live.textContent).toContain('Local model ready');
  expect(vi.mocked(predict)).toHaveBeenCalled();
  expect(document.getElementById('camera-start')!.disabled).toBe(false);
  expect(document.getElementById('gesture-pause')!.disabled).toBe(false);
  expect((document.getElementById('dwell') as HTMLInputElement).disabled).toBe(false);
});

test('opens and closes the local collection panel',()=>{
  mountCameraPanel((_cmd:string)=>{},mode);
  const app=document.getElementById('app')!;
  const collection=document.querySelector<HTMLElement>('.collection-panel')!;
  expect(collection.hidden).toBe(true);
  document.getElementById('collect-open')!.click();
  expect(collection.hidden).toBe(false);
  expect(app.dataset.collecting).toBe('true');
  document.getElementById('collect-close')!.click();
  expect(collection.hidden).toBe(true);
  expect(app.dataset.collecting).toBe('false');
});

test('renders English labels by default and translates on language change',()=>{
  mountCameraPanel((_cmd:string)=>{},mode);
  expect(document.getElementById('camera-start')!.textContent).toBe('Start camera');
  setUiLang('tr');
  expect(document.getElementById('camera-start')!.textContent).toBe('Kameray\u0131 ba\u015flat');
});
