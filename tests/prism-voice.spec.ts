import {expect,test} from '@playwright/test';

test('voice control is offline only, play speaks results, stop cancels', async({page})=>{
 await page.addInitScript(()=>{
   const speech:string[]=[];
   const state={speech,cancels:0,local:false};
   Reflect.set(window,'observedVoice',state);
   const synth=new EventTarget();
   Object.assign(synth,{
     getVoices:()=>['Online Natural','David','Microsoft Zira'].map((name,i)=>({name,lang:'en-US',voiceURI:name,localService:i!==0})),
     speak:(utterance:SpeechSynthesisUtterance)=>speech.push(utterance.voice?.name+' '+utterance.text),
     cancel:()=>{state.cancels++}
   });
   class Recognition{
     processLocally=false;
     onresult?:Function;
     start(){state.local=this.processLocally;this.onresult?.({results:[[{transcript:'x squared minus four'}]]})}
     abort(){}
     stop(){}
   }
   Object.defineProperty(window,'speechSynthesis',{value:synth});
   Reflect.set(window,'SpeechSynthesisUtterance',class{constructor(public text:string){}});
   Reflect.set(window,'SpeechRecognition',Recognition);
 });
 await page.goto('./');
 await page.locator('#graph-mode-toggle').click();
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.locator('.graph-voice summary').first().click();
 await page.locator('#graph-listen').click();
 const state=()=>page.evaluate(()=>Reflect.get(window,'observedVoice'));
 await expect.poll(async()=>(await state()).local).toBe(true);
 await expect(page.locator('#graph-f')).toHaveValue(/x\s*\^2\s*-\s*4/);
 await page.locator('#graph-sound').click();
 await page.locator('#graph-play').click();
 await expect.poll(async()=>(await state()).speech.join(' '),{timeout:9000}).toMatch(/Zira.*(minimum|vertex)/i);
 expect((await state()).speech.join(' ')).toMatch(/root/i);
 const before=(await state()).cancels;
 await page.locator('#graph-stop').click();
 expect((await state()).cancels).toBeGreaterThan(before);
});

test('calculator is opt-in, isolated and imports only on command',async({page})=>{
 let requests=0;
 await page.route('https://www.desmos.com/**',route=>{
   requests++;
   return route.fulfill({contentType:'application/javascript',body:`
   window.Desmos={GraphingCalculator:()=>({
     getExpressions:()=>[{type:'expression',latex:'y=x^{2}-9'}],
     graphpaperBounds:{mathCoordinates:{left:-5,right:5,bottom:-12,top:15}}
   })};`});
 });
 await page.goto('./');await page.keyboard.press('m');
 await page.locator('.graph-voice summary').click();
 expect(requests).toBe(0);
 await page.locator('#graph-desmos-key').fill('test-only');
 await page.locator('#graph-desmos-connect').click();
 const frame=page.locator('.graph-voice iframe');
 await expect(frame).toHaveAttribute('sandbox','allow-scripts');
 await frame.contentFrame().getByRole('button',{name:/Import curves/}).click();
 await expect(page.locator('#graph-expression')).toContainText('x^2-9');
 await expect(page.locator('#graph-xmin')).toHaveValue('-5');
 expect(requests).toBe(1);
 await page.locator('#graph-desmos-connect').click();
 await expect(frame).toHaveCount(0);
});
