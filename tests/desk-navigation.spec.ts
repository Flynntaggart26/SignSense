import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('top navigation isolates the modes and preserves the current study material',async({page})=>{
 await page.goto('./');
 const modes=page.getByRole('navigation',{name:'Study modes'});
 await page.locator('#workspace-cards').click();
 await modes.getByText('Graph exploration').click();
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await expect(page.locator('.sidebar')).toBeHidden();
 await expect(modes.getByText('Sound alerts')).toHaveCount(0);
 await modes.getByText('Study desk').click();
 await expect(page.locator('#graph-panel')).toBeHidden();
 await expect(page.locator('#cards')).toBeVisible();
 await expect(modes.getByText('Study desk')).toHaveAttribute('aria-pressed','true');
});

test('motion controls can be reopened and release the camera on mode change',async({page})=>{
 await page.addInitScript(()=>{
   const media=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
   navigator.mediaDevices.getUserMedia=async constraints=>{
     const stream=await media(constraints);
     Reflect.set(window,'deskTrack',stream.getVideoTracks()[0]);return stream;
   };
 });
 await page.goto('./');
 const summary=page.locator('#motion summary');
 await summary.click();
 await page.getByLabel('Navigation method').selectOption('gaze');
 await page.locator('#motion-start').click();
 await expect(page.locator('#motion-body [role=status]')).toContainText('both eyes',{timeout:20000});
 await page.locator('#graph-mode-toggle').click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'deskTrack')?.readyState)).toBe('ended');
 await page.getByRole('button',{name:'Study desk',exact:true}).click();
 await summary.click();
 await expect(page.locator('#motion-start')).toHaveText('Start');
});

test('motion controls and accessibility panel fit narrow screens and have accessible labels',async({page})=>{
 await page.setViewportSize({width:320,height:800});
 await page.goto('./');
 for(const sel of ['#motion summary','#assist-details summary']){
   await page.locator(sel).click();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
   expect(audit.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
 }
 const panel=page.locator('.a11y-panel');
 await page.locator('.access-open').click();
 await expect(panel).toBeVisible();
 await panel.locator('#a11y-ui-lang').selectOption('tr');
 await expect(panel.getByRole('button',{name:'PDF sayfasını oku'})).toBeVisible();
 await expect(panel.locator('button')).toHaveCount(5);
 for(const button of await panel.locator('button').all()){
   const box=await button.boundingBox();
   expect(box?.height).toBeGreaterThanOrEqual(44);
   expect(box?.width).toBeGreaterThanOrEqual(44);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(audit.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
});

test('a calibrated tilt turns the PDF page and gaze can turn it back',async({page})=>{
 await page.addInitScript(()=>{
   const WorkerClass=window.Worker;
   window.Worker=function(script:string|URL,options?:WorkerOptions){
     if(!String(script).includes('face.worker.js'))return new WorkerClass(script,options);
     const fake={
       onmessage:null as null|((event:MessageEvent)=>void),terminate(){},
       postMessage(message:{type:string,image?:ImageBitmap}){
         message.image?.close();
         const data=message.type==='init'?{type:'ready'}:{
           type:'frame',yaw:0,pitch:Reflect.get(window,'tilt')??0,
           gazeX:Reflect.get(window,'gaze')??0,at:performance.now()
         };
         this.onmessage?.({data} as MessageEvent);
       }
     };
     return fake as unknown as Worker;
   } as typeof Worker;
 });
 await page.goto('./');
 const current=page.locator('#reader [aria-current=true]');
 await expect(current).toHaveAttribute('data-page','1',{timeout:20000});
 await page.locator('#motion summary').click();
 await page.getByLabel('Navigation method').selectOption('tilt');
 await page.locator('#motion-start').click();
 await page.locator('#motion-calibrate').click();
 await page.evaluate(()=>Reflect.set(window,'tilt',-16));
 await expect(current).toHaveAttribute('data-page','2');
 await page.getByLabel('Navigation method').selectOption('gaze');
 await page.locator('#motion-calibrate').click();
 await page.evaluate(()=>Reflect.set(window,'gaze',.18));
 await expect(current).toHaveAttribute('data-page','1');
});

test('a sideways head turn also turns the PDF page',async({page})=>{
 await page.addInitScript(()=>{
   const WorkerClass=window.Worker;
   window.Worker=function(script:string|URL,options?:WorkerOptions){
     if(!String(script).includes('face.worker.js'))return new WorkerClass(script,options);
     const fake={
       onmessage:null as null|((event:MessageEvent)=>void),terminate(){},
       postMessage(message:{type:string,image?:ImageBitmap}){
         message.image?.close();
         const data=message.type==='init'?{type:'ready'}:{
           type:'frame',yaw:Reflect.get(window,'headYaw')??0,pitch:0,gazeX:0,
           noseY:Reflect.get(window,'nose')??.45,at:performance.now()
         };
         this.onmessage?.({data} as MessageEvent);
       }
     };
     return fake as unknown as Worker;
   } as typeof Worker;
 });
 await page.goto('./');
 await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf');
 const current=page.locator('#reader [aria-current=true]');
 await expect(current).toHaveAttribute('data-page','1',{timeout:20000});
 await page.locator('#motion summary').click();
 await page.locator('#motion-start').click();
 const status=page.locator('#motion-body [role=status]');
 await expect(status).toContainText('Tracking your nose',{timeout:10000});
 // Nose down turns page 1 -> 2.
 await page.evaluate(()=>Reflect.set(window,'nose',.5));
 await expect(current).toHaveAttribute('data-page','2',{timeout:5000});
 // A deliberate head turn to the right still works during the nose cooldown: page 2 -> 3.
 await page.evaluate(()=>Reflect.set(window,'headYaw',-16));
 await expect(current).toHaveAttribute('data-page','3',{timeout:5000});
 // The return turn during the horizontal cooldown is ignored.
 await page.evaluate(()=>Reflect.set(window,'headYaw',16));
 await page.waitForTimeout(900);
 await expect(current).toHaveAttribute('data-page','3');
});

test('nose-tip tracking starts without manual calibration and waits out the return motion',async({page})=>{
 await page.addInitScript(()=>{
   const WorkerClass=window.Worker;
   window.Worker=function(script:string|URL,options?:WorkerOptions){
     if(!String(script).includes('face.worker.js'))return new WorkerClass(script,options);
     const fake={
       onmessage:null as null|((event:MessageEvent)=>void),terminate(){},
       postMessage(message:{type:string,image?:ImageBitmap}){
         message.image?.close();
         const data=message.type==='init'?{type:'ready'}:{
           type:'frame',yaw:0,pitch:0,gazeX:0,noseY:Reflect.get(window,'nose')??.45,at:performance.now()
         };
         this.onmessage?.({data} as MessageEvent);
       }
     };
     return fake as unknown as Worker;
   } as typeof Worker;
 });
 await page.goto('./');
 const current=page.locator('#reader [aria-current=true]');
 await expect(current).toHaveAttribute('data-page','1',{timeout:20000});
 await page.locator('#motion summary').click();
 await page.locator('#motion-start').click();
 const status=page.locator('#motion-body [role=status]');
 await expect(status).toContainText('Tracking your nose',{timeout:10000});
 await expect(page.locator('.motion-preview')).toBeVisible();
 await page.evaluate(()=>Reflect.set(window,'nose',.5));
 await expect(current).toHaveAttribute('data-page','2',{timeout:5000});
 await expect(status).toContainText('Next.');
 // The return motion during the short cooldown is ignored.
 await page.evaluate(()=>Reflect.set(window,'nose',.4));
 await page.waitForTimeout(600);
 await expect(current).toHaveAttribute('data-page','2');
 // A brief pause at center re-arms, then nose up goes back a page.
 await page.evaluate(()=>Reflect.set(window,'nose',.45));
 await page.waitForTimeout(500);
 await page.evaluate(()=>Reflect.set(window,'nose',.4));
 await expect(current).toHaveAttribute('data-page','1',{timeout:5000});
});
