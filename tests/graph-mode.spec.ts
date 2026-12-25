import {test,expect} from '@playwright/test';
test('graph toggle stays in reading mode during a running demo',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Start demo'}).click();
 await expect(page.locator('#tour-stop')).toBeVisible();await page.keyboard.press('m');
 await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
 await page.getByRole('button',{name:'Stop preview'}).click();
});
test('one owner, same reader',async({page})=>{
 await page.goto('./');
 const step=page.locator('#reader [aria-current=true]');
 const id=await step.getAttribute('data-passage');
 await expect(page.locator('#reader [data-passage]').nth(1)).toBeAttached();
 await page.keyboard.press('h');
 for(let i=0;i<3;i++){
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
  await page.keyboard.press('ArrowDown');
  await page.locator('#graph-panel h2').focus();
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
  await expect(step).toHaveAttribute('data-passage',id!);
  await expect(page.locator('#reader mark')).toHaveCount(1);
 }
 const second=await page.locator('#reader [data-passage]').nth(1).getAttribute('data-passage');
 await page.keyboard.press('ArrowDown');
 await expect(step).toHaveAttribute('data-passage',second!);
});

test('graph controls work after leaving and entering again',async({page})=>{
 await page.goto('./');const toggle=page.getByRole('button',{name:'Graph exploration',exact:true});await toggle.click();
 await expect(page.locator('#graph-value')).toContainText('f(x) = -4.000',{timeout:15000});
 await expect(page.locator('#graph-live')).toContainText('minimum');
 await page.locator('#graph-title').focus();await page.keyboard.press('Space');
 await expect(page.locator('#graph-stop')).toBeEnabled({timeout:5000});
 await page.getByRole('button',{name:'Stop',exact:true}).click();
 await page.locator('#graph-mode-toggle').click();await expect(page.locator('#reader')).toBeVisible();
 await page.locator('#graph-mode-toggle').click();await expect(page.locator('#graph-value')).toContainText('f(x)');
 const slider=page.getByRole('slider',{name:'X position'});await page.getByRole('button',{name:'Next point',exact:true}).click();await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(-2,4);
 await page.getByRole('button',{name:'Settings',exact:true}).click();await expect(page.getByText('Function, bounds and CSV settings')).toBeVisible();
});

test('graph keyboard uses fine and coarse movement, point keys and playback toggle',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration',exact:true}).click();
 await expect(page.locator('#graph-value')).toContainText('f(x)');
 const slider=page.getByRole('slider',{name:'X position'});await page.locator('#graph-title').focus();
 await page.keyboard.press('ArrowRight');await expect(slider).toHaveValue('0.08');
 await page.keyboard.press('Shift+ArrowRight');await expect(slider).toHaveValue('0.088');
 await page.keyboard.press('ArrowUp');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(0,5);
 await page.keyboard.press('ArrowDown');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(2,5);
 await page.keyboard.press('Home');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(-4,5);
 await page.keyboard.press('End');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(4,5);
 await slider.focus();await page.keyboard.press('Space');await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();
 await page.keyboard.press('Space');await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled();
});

test('hiding the page stops manual graph audio even when Stop is disabled',async({page})=>{
 await page.addInitScript(()=>{
  class Parameter { value=0;cancelScheduledValues(_at:number){}setValueAtTime(value:number,_at:number){this.value=value}linearRampToValueAtTime(value:number,_at:number){this.value=value}setTargetAtTime(value:number,_at:number,_constant:number){this.value=value} }
  class Gain { gain=new Parameter();connect(target:unknown){return target}disconnect(){} }
  class Oscillator { frequency=new Parameter();type:OscillatorType='sine';onended:(()=>void)|null=null;connect(target:unknown){return target}start(){}stop(){}disconnect(){} }
  const gains:Gain[]=[];
  class FakeAudioContext {state='running';currentTime=1;destination={};resume(){}close(){this.state='closed'}createGain(){const node=new Gain();gains.push(node);return node}createOscillator(){return new Oscillator()}createStereoPanner(){return {pan:new Parameter(),connect:(target:unknown)=>target,disconnect(){}}} }
  (window as unknown as {AudioContext:typeof AudioContext;__graphGains:Gain[]}).AudioContext=FakeAudioContext as unknown as typeof AudioContext;
  (window as unknown as {__graphGains:Gain[]}).__graphGains=gains;
 });
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.locator('#graph-value')).toContainText('f(x)');
 await page.locator('#graph-sound').click();await expect(page.getByRole('button',{name:'Sound enabled'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled();
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBeGreaterThan(0);
 await page.locator('#graph-title').focus();await page.keyboard.press('m');await expect(page.locator('#reader')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBe(0);
 await page.keyboard.press('m');await expect(page.locator('#graph-value')).toContainText('f(x)');
 await page.locator('#graph-sound').click();await expect(page.getByRole('button',{name:'Sound enabled'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBeGreaterThan(0);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBe(0);
});

test('natural playback completion silences the final sustained note',async({page})=>{
 test.setTimeout(45000);
 await page.addInitScript(()=>{
  // Isolate the tone engine. A spoken summary has its own Stop lifecycle in prism-voice.spec.ts.
  Object.defineProperty(window,'speechSynthesis',{value:undefined});
  class Parameter {value=0;cancelScheduledValues(_at:number){}setValueAtTime(value:number,_at:number){this.value=value}linearRampToValueAtTime(value:number,_at:number){this.value=value}setTargetAtTime(value:number,_at:number,_constant:number){this.value=value}}
  class Gain {gain=new Parameter();connect(target:unknown){return target}disconnect(){}}
  class Oscillator {frequency=new Parameter();type:OscillatorType='sine';onended:(()=>void)|null=null;connect(target:unknown){return target}start(){}stop(){}disconnect(){}}
  const gains:Gain[]=[];
  class FakeAudioContext {state='running';currentTime=1;destination={};resume(){}close(){this.state='closed'}createGain(){const node=new Gain();gains.push(node);return node}createOscillator(){return new Oscillator()}createStereoPanner(){return {pan:new Parameter(),connect:(target:unknown)=>target,disconnect(){}}}}
  (window as unknown as {AudioContext:typeof AudioContext;__graphGains:Gain[]}).AudioContext=FakeAudioContext as unknown as typeof AudioContext;
  (window as unknown as {__graphGains:Gain[]}).__graphGains=gains;
 });
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.getByRole('button',{name:'Play graph'})).toBeEnabled();
 await page.getByRole('button',{name:'Play graph'}).click();
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled({timeout:10000});
 await expect.poll(()=>page.evaluate(()=>Number((window as unknown as {__graphGains:{gain:{value:number}}[]}).__graphGains[0].gain.value))).toBe(0);
});
