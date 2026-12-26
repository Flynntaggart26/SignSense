import {test,expect} from '@playwright/test';

test('local read aloud filters cloud voices and stops when switching modes',async({page})=>{
 await page.addInitScript(()=>{
   const voices=[{name:'Remote',lang:'tr-TR',localService:false},{name:'Zira',lang:'en-US',localService:true}];
   Object.defineProperty(window,'speechSynthesis',{value:Object.assign(new EventTarget(),{
     getVoices:()=>voices,speak:(u:SpeechSynthesisUtterance)=>Reflect.set(window,'spoken',u.text),
     cancel:()=>Reflect.set(window,'spoken',''),pause(){},resume(){}
   })});
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(public text:string){}}});
 });
 await page.goto('./');
 await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
 await page.locator('#read-aloud').click({timeout:4000});
 await expect(page.locator('#voice-list')).toContainText('Zira');
 await expect(page.locator('#voice-list')).not.toContainText('Remote');
 await expect(page.locator('#voice-list optgroup[label="Browser voices"] option')).toHaveCount(1);
 await expect(page.locator('#voice-list optgroup[label="Turkish neural voices"] option')).toHaveCount(2);
 await page.locator('#voice-play').click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'spoken'))).toBeTruthy();
 await page.locator('#voice-pause').click();await expect(page.locator('#voice-pause')).toHaveText('Resume');
 await page.locator('#graph-mode-toggle').click();
 await expect(page.locator('#graph-panel')).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'spoken'))).toBe('');
});
test('reader uses sharp paper and the dashboard has distinct tools',async({page})=>{
 await page.goto('./');
 const paper=page.locator('.pdf-page[data-rendered=true]').first();
 await expect(paper).toBeVisible({timeout:20000});
 expect(await paper.evaluate((el:HTMLCanvasElement)=>el.width/el.clientWidth)).toBeGreaterThan(1.85);
 await expect(page.locator('.sidebar .material-progress')).toBeVisible();
 await page.locator('#graph-mode-toggle').click();
 await expect(page.locator('.plot-presets button')).toHaveCount(4);
 await expect(page.locator('#graph-panel')).toBeVisible();
});

test('voice refresh keeps the selected voice and narration advances the marked passage',async({page})=>{
 await page.addInitScript(()=>{
   const voices=['David','Zira'].map(name=>({name,lang:'en-US',voiceURI:name,localService:true}));
   const synth=Object.assign(new EventTarget(),{
     getVoices:()=>voices,speak:(u:SpeechSynthesisUtterance)=>Reflect.set(window,'utterance',u),cancel(){}
   });
   Reflect.set(window,'reorder',()=>{voices.reverse();synth.dispatchEvent(new Event('voiceschanged'))});
   Object.defineProperty(window,'speechSynthesis',{value:synth});
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(public text:string){}}});
 });
 await page.goto('./');
 await expect(page.locator('#reader [data-passage]').nth(1)).toBeAttached({timeout:20000});
 await page.locator('#read-aloud').click();
 await page.locator('#voice-list').selectOption({index:1});
 await page.evaluate(()=>Reflect.get(window,'reorder')());
 expect.soft(await page.locator('#voice-list option:checked').textContent()).toContain('Zira');
 await page.locator('#voice-play').click();
 await page.evaluate(()=>Reflect.get(window,'utterance').onend());
 await expect(page.locator('#reader .narrating')).toHaveAttribute('aria-current','true',{timeout:1500});
 await page.locator('#mark').click();
 await expect(page.locator('#reader .narrating mark')).toHaveCount(1);
});
