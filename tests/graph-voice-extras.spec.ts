import {test,expect} from '@playwright/test';

const stubSpeech=()=>{
  const spoken:string[]=[];
  let cancelled=0;
  const voices=[
    {name:'Zira',lang:'en-US',localService:true,voiceURI:'Zira'},
    {name:'Filiz',lang:'tr-TR',localService:true,voiceURI:'Filiz'},
  ];
  const synth=Object.assign(new EventTarget(),{
    getVoices:()=>voices,
    speak:(utterance:SpeechSynthesisUtterance)=>{spoken.push(utterance.text);},
    cancel:()=>{cancelled++;},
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
  Reflect.set(window,'speechCancelled',()=>cancelled);
};

test('graph voice preview speaks through the scoped voice and Stop ends it',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.goto('./');
  await page.locator('#graph-mode-toggle').click();
  await expect(page.locator('#graph-play')).toBeEnabled({timeout:15000});
  await page.locator('.graph-voice summary').click();
  const voices=page.locator('#graph-voice');
  await expect(voices).toContainText('Zira');
  await expect(page.locator('#graph-voice-status')).toContainText('Speech stays on this device.');
  await page.locator('#graph-voice-preview').click();
  await expect(page.locator('#graph-stop')).toBeEnabled();
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'spoken'))).toContain('Explore the curve from left to right.');
  const before=await page.evaluate(()=>Reflect.get(window,'speechCancelled')());
  await page.locator('#graph-stop').click();
  await expect(page.locator('#graph-stop')).toBeDisabled();
  expect(await page.evaluate(()=>Reflect.get(window,'speechCancelled')())).toBeGreaterThan(before);
});

test('overview read aloud uses the graph voice language and does not start the sweep',async({page})=>{
  await page.addInitScript(stubSpeech);
  await page.goto('./');
  await page.locator('#graph-mode-toggle').click();
  await expect(page.locator('#graph-play')).toBeEnabled({timeout:15000});
  await page.locator('.graph-voice summary').click();
  await page.locator('#overview-open').click();
  await page.locator('#overview-read').click();
  await expect.poll(()=>page.evaluate(()=>(Reflect.get(window,'spoken') as string[]).join(' '))).toContain('Graph overview for f(x).');
  await expect(page.locator('#graph-play')).toBeEnabled();
  await expect(page.locator('#graph-x')).toHaveValue('0');
  await page.waitForTimeout(200);
  await expect(page.locator('#graph-x')).toHaveValue('0');
  await page.locator('#graph-speak-language').selectOption('tr-TR');
  await expect(page.locator('#graph-voice')).toContainText('Filiz');
  await page.locator('#overview-read').click();
  await expect.poll(async()=>{
    const texts=await page.evaluate(()=>Reflect.get(window,'spoken') as string[]);
    return texts.at(-1)??'';
  }).toContain('grafiğine genel bakış');
  await page.waitForTimeout(200);
  await expect(page.locator('#graph-x')).toHaveValue('0');
  await expect(page.locator('#graph-play')).toBeEnabled();
});
