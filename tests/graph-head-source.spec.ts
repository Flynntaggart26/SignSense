import {test,expect} from '@playwright/test';
test('camera denial keeps manual graph navigation available',async({page})=>{
 await page.goto('./');
 await page.evaluate(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{throw new DOMException('Denied','NotAllowedError')}})});
 await page.keyboard.press('m');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Camera unavailable');
 const x=page.getByRole('slider',{name:'X position'});
 await x.press('ArrowRight');
 expect(Number(await x.inputValue())).toBeCloseTo(0.08,5);
 await page.locator('#graph-title').focus();await page.keyboard.press('m');
 await expect(page.locator('#reader')).toBeVisible();
});

test('local face worker initializes from the packaged model and processes fake camera frames',async({page})=>{
 await page.context().grantPermissions(['camera']);
 const modelRequests:string[]=[];
 page.on('request',request=>{if(request.url().includes('/vision/'))modelRequests.push(request.url())});
 await page.goto('./');await page.keyboard.press('m');
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Face unavailable', {timeout:20000});
 expect(modelRequests.some(url=>url.endsWith('/vision/face_landmarker.task'))).toBe(true);
 await page.getByRole('slider',{name:'X position'}).press('ArrowRight');
 await expect(page.locator('#graph-head-status')).toContainText('paused by manual navigation');
 await expect(page.getByRole('button',{name:'Disable head control'})).toBeDisabled();
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Face unavailable',{timeout:20000});
 await page.locator('#graph-mode-toggle').click();
 await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
});

test('face worker errors after initialization are reported and stop camera access',async({page})=>{
 await page.context().grantPermissions(['camera']);
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;
  window.Worker=function(script: string|URL,options?:WorkerOptions){
   if(String(script).includes('face.worker.js')){
    const fake={onmessage:null as ((event:MessageEvent)=>void)|null,onerror:null as ((event:ErrorEvent)=>void)|null,terminate(){},postMessage(message:{type:string}){if(message.type==='init')setTimeout(()=>this.onmessage?.({data:{type:'ready'}} as MessageEvent),0);if(message.type==='frame')setTimeout(()=>this.onmessage?.({data:{type:'error',message:'injected tracking failure'}} as MessageEvent),0)}};
    return fake as unknown as Worker;
   }
   return new NativeWorker(script,options);
  } as typeof Worker;
 });
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.locator('#graph-value')).toContainText('f(x)');
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Face tracking worker failed',{timeout:10000});
 await expect(page.getByRole('button',{name:'Disable head control'})).toBeDisabled();
});

test('C calibrates from headings and buttons only when Study shortcuts are enabled',async({page})=>{
 await page.context().grantPermissions(['camera']);
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;
  window.Worker=function(script:string|URL,options?:WorkerOptions){
   if(String(script).includes('face.worker.js')){
    const fake={onmessage:null as ((event:MessageEvent)=>void)|null,onerror:null as ((event:ErrorEvent)=>void)|null,terminate(){},postMessage(message:{type:string}){if(message.type==='init')setTimeout(()=>this.onmessage?.({data:{type:'ready'}} as MessageEvent),0);if(message.type==='frame')setTimeout(()=>this.onmessage?.({data:{type:'frame',yaw:5,at:performance.now()}} as MessageEvent),0)}};
    return fake as unknown as Worker;
   }
   return new NativeWorker(script,options);
  } as typeof Worker;
 });
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();await expect(page.locator('#graph-value')).toContainText('f(x)');
 await page.getByRole('button',{name:'Enable head control'}).click();await expect(page.getByRole('button',{name:'Calibrate'})).toBeEnabled({timeout:10000});
 await page.locator('#graph-title').focus();await page.keyboard.press('Shift+c');await expect(page.locator('#graph-head-status')).toContainText('Camera on.');
 await page.keyboard.press('c');await expect(page.locator('#graph-head-status')).toContainText('Calibrated.');
 await page.getByRole('button',{name:'Access'}).click();await page.getByLabel('Study shortcuts').uncheck();await page.getByRole('button',{name:'Close'}).click();
 await page.locator('#graph-head-disable').focus();await page.keyboard.press('c');await expect(page.locator('#graph-head-status')).toHaveText('Calibrated. Recalibrate any time your position changes.');
});
