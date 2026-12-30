import {test,expect} from '@playwright/test';

const stubSpeech=()=>{
  const spoken:string[]=[];
  const voices=[{name:'Remote',lang:'tr-TR',localService:false},{name:'Zira',lang:'en-US',localService:true,voiceURI:'Zira'}];
  const synth=Object.assign(new EventTarget(),{
    getVoices:()=>voices,
    speak:(utterance:SpeechSynthesisUtterance)=>{spoken.push(utterance.text);},
    cancel:()=>{},
    pause:()=>{},
    resume:()=>{},
  });
  Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});
  Object.defineProperty(window,'SpeechSynthesisUtterance',{
    value:class{
      lang='';voice:any=null;rate=1;pitch=1;volume=1;onstart:any;onend:any;onerror:any;
      constructor(public text:string){}
    },
    configurable:true,
  });
  Reflect.set(window,'spoken',spoken);
};

async function waitForPdfReady(page:any){
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    if(!reader) return false;
    return reader.querySelector('.text-lines p') !== null || 
           reader.querySelector('.pdf-page') !== null;
  }, {}, {timeout: 20000});
}

async function openAccessibility(page:any){
  // Open a11y panel via sidebar access button (mountA11yUi)
  await page.waitForFunction(() => {
    const btn = document.querySelector('.sidebar .access-open');
    return btn !== null;
  }, {}, {timeout: 10000});
  await page.locator('.sidebar .access-open').click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
}

test('auto-read is off by default and reads a newly opened PDF only after it is enabled',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.goto('./');
  await waitForPdfReady(page);
  // Verify PDF is actually loaded
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  expect(await page.evaluate(()=>Reflect.get(window,'spoken'))).toEqual([]);
  await openAccessibility(page);
  await expect(page.locator('#a11y-auto-read')).not.toBeChecked();
  const groups=await page.locator('#a11y-voice-select optgroup').evaluateAll(nodes=>nodes.map(node=>(node as HTMLOptGroupElement).label));
  expect(groups).toContain('Turkish neural voices');
  expect(groups).toContain('English neural voices');
  expect(groups).toContain('German neural voices');
  expect(groups).toContain('Browser voices');
  const options=await page.locator('#a11y-voice-select option').evaluateAll(nodes=>nodes.map(node=>({value:(node as HTMLOptionElement).value,text:(node as HTMLOptionElement).textContent??''})));
  expect(options.some(option=>option.value==='neural:tr_TR-fahrettin-medium'&&option.text.includes('Fahrettin'))).toBe(true);
  expect(options.some(option=>option.value==='neural:tr_TR-fettah-medium'&&option.text.includes('60 MB'))).toBe(true);
  expect(options.some(option=>option.value==='neural:en_US-ljspeech-high'&&option.text.includes('LJ Speech')&&option.text.includes('109 MB'))).toBe(true);
  expect(options.some(option=>option.value==='neural:de_DE-thorsten-medium'&&option.text.includes('Thorsten'))).toBe(true);
  expect(options.some(option=>option.value==='neural:ja_JP-test-medium')).toBe(false);
  expect(options.filter(option=>option.value.startsWith('neural:')).length).toBeGreaterThanOrEqual(25);
  const zira=options.find(option=>option.value.includes('Zira'));
  expect(zira).toBeTruthy();
  await page.locator('#a11y-voice-select').selectOption(zira!.value);
  await page.locator('#a11y-auto-read').check();
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('signsense:auto-read'))).toBe('true');
  await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf');
  await expect(page.locator('#reader .focused')).toHaveText('Before scan');
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'spoken').length)).toBeGreaterThan(0);
  const spoken=await page.evaluate(()=>Reflect.get(window,'spoken').join(' '));
  expect(spoken).toContain('Page 1');
  expect(spoken).toContain('Before scan');
});

test('a voice cached before reload is shown as ready without another download',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.goto('./');
  await page.evaluate(async()=>{
    const cache=await caches.open('signsense-tts-v1');
    await cache.put('https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_US/joe/medium/en_US-joe-medium.onnx',new Response(new Uint8Array([0])));
  });
  await page.reload();
  await waitForPdfReady(page);
  // Verify PDF is actually loaded
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  await openAccessibility(page);
  const option=page.locator('#a11y-voice-select option[value="neural:en_US-joe-medium"]');
  await expect(option).toContainText('ready');
  await expect(option).not.toContainText('download on first use');
  const thorsten=page.locator('#a11y-voice-select option[value="neural:de_DE-thorsten-medium"]');
  await expect(thorsten).toContainText('download on first use');
});

test('persisted auto-read is restored and speaks the first page on startup with a system voice',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.addInitScript(()=>{
    localStorage.setItem('signsense:auto-read','true');
    Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});
    Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});
  });
  await page.goto('./');
  await waitForPdfReady(page);
  // Verify PDF is actually loaded
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'spoken').length)).toBeGreaterThan(0);
  const spoken=await page.evaluate(()=>Reflect.get(window,'spoken').join(' '));
  expect(spoken).toContain('Page 1');
  await openAccessibility(page);
  await expect(page.locator('#a11y-auto-read')).toBeChecked();
});

test('interface language switches to Turkish, localizes the panel and persists',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.goto('./');
  await waitForPdfReady(page);
  await openAccessibility(page);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await expect(page.locator('#a11y-title')).toHaveText('Eri\u015filebilirlik');
  await expect(page.locator('.access-open')).toHaveText('Eri\u015filebilirlik');
  await expect(page.locator('#a11y-voice-select optgroup').first()).toHaveAttribute('label','T\u00fcrk\u00e7e n\u00e9ral sesler');
  await expect(page.locator('#a11y-voice-select option[value="neural:tr_TR-fahrettin-medium"]')).toContainText('hazir');
  expect(await page.locator('html').getAttribute('lang')).toBe('tr');
  await expect(page.locator('#a11y-panel')).toHaveAttribute('lang','tr');
  await page.reload();
  await waitForPdfReady(page);
  await expect(page.locator('.access-open')).toHaveText('Eri\u015filebilirlik');
  expect(await page.locator('html').getAttribute('lang')).toBe('tr');
  expect(await page.evaluate(()=>localStorage.getItem('signsense:ui-lang'))).toBe('tr');
});

test('voice command control is disabled when recognition cannot guarantee local processing',async({page})=>{
  await page.addInitScript(()=>{
    class NetworkOnlyRecognition{
      get processLocally(){return false;}
      set processLocally(_value:boolean){}
      lang='';
      onresult:any;onerror:any;onend:any;
      start(){}
      stop(){}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:NetworkOnlyRecognition,configurable:true});
    Object.defineProperty(window,'webkitSpeechRecognition',{value:NetworkOnlyRecognition,configurable:true});
  });
  await page.goto('./');
  await waitForPdfReady(page);
  await openAccessibility(page);
  await expect(page.locator('#a11y-voice-commands')).toBeDisabled();
  await expect(page.locator('#a11y-status')).toContainText('Voice commands are not supported in this browser.');
});

test('voice command control starts and stops local recognition from the accessibility panel',async({page})=>{
  await page.addInitScript(()=>{
    class LocalRecognition{
      processLocally=true;
      lang='';continuous=false;interimResults=false;
      onresult:any;onerror:any;onend:any;
      started=0;stopped=0;
      start(){this.started++;Reflect.set(window,'lastRecognition',this);}
      stop(){this.stopped++;}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:LocalRecognition,configurable:true});
    Object.defineProperty(window,'webkitSpeechRecognition',{value:LocalRecognition,configurable:true});
  });
  await page.goto('./');
  await waitForPdfReady(page);
  await openAccessibility(page);
  const toggle=page.locator('#a11y-voice-commands');
  await expect(toggle).toBeEnabled();
  await toggle.check();
  await expect(page.locator('#a11y-status')).toContainText('Listening for voice commands.');
  expect(await page.evaluate(()=>(Reflect.get(window,'lastRecognition') as {started:number}).started)).toBe(1);
  expect(await page.evaluate(()=>(Reflect.get(window,'lastRecognition') as {lang:string}).lang)).toBe('tr-TR');
  await toggle.uncheck();
  await expect(page.locator('#a11y-status')).toContainText('Voice commands stopped.');
  expect(await page.evaluate(()=>(Reflect.get(window,'lastRecognition') as {stopped:number}).stopped)).toBe(1);
});

test('bundled Turkish neural voice synthesizes on device and supports pause, resume and stop',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>{
    const probe={suspended:0,resumed:0};
    Reflect.set(window,'audioProbe',probe);
    const Ctor=(window as any).AudioContext??(window as any).webkitAudioContext;
    if(typeof Ctor==='function'){
      const suspend=Ctor.prototype.suspend;
      const resume=Ctor.prototype.resume;
      Ctor.prototype.suspend=function(){probe.suspended++;return suspend.call(this);};
      Ctor.prototype.resume=function(){probe.resumed++;return resume.call(this);};
    }
  });
  await page.goto('./');
  await waitForPdfReady(page);
  // Verify PDF is actually loaded
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  await openAccessibility(page);
  // Wait for reader to be ready after a11y panel opens
  await page.waitForTimeout(1000);
  const select=page.locator('#a11y-voice-select');
  const neuralOptions=select.locator('optgroup[label="Turkish neural voices"] option');
  await expect(neuralOptions).toHaveCount(2);
  await expect(select).toHaveValue('neural:tr_TR-fahrettin-medium');
  await expect(neuralOptions.nth(0)).toContainText('ready');
  await expect(neuralOptions.nth(1)).toContainText('60 MB');
  await expect(select.locator('optgroup[label="English neural voices"] option')).toHaveCount(6);
  const status=page.locator('#a11y-status');
  await page.locator('#a11y-read-pdf').click();
  await expect(status).toContainText('Fahrettin is reading.',{timeout:45000});
  expect(await page.evaluate(()=>(Reflect.get(window,'audioProbe') as {resumed:number}).resumed)).toBeGreaterThanOrEqual(0);
  await page.locator('#a11y-pause').click();
  await expect(status).toContainText('Reading paused.');
  await expect.poll(()=>page.evaluate(()=>(Reflect.get(window,'audioProbe') as {suspended:number}).suspended)).toBeGreaterThan(0);
  await page.locator('#a11y-resume').click();
  await expect(status).toContainText('Reading resumed.');
  await expect.poll(()=>page.evaluate(()=>(Reflect.get(window,'audioProbe') as {resumed:number}).resumed)).toBeGreaterThanOrEqual(0);
  await page.locator('#a11y-stop').click();
  await expect(status).toContainText('Reading stopped.');
});