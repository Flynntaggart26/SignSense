import {test,expect} from '@playwright/test';

test('production graph examples remain local and load offline',async({page,context})=>{
 test.skip(!process.env.SOUND_BASE,'Set SOUND_BASE to a fresh production preview URL.');
 const external:string[]=[];
 const modelRequests:string[]=[];
 context.on('request',request=>{const url=request.url();if(url.includes('/vision/'))modelRequests.push(url);if(new URL(url).origin!==new URL(process.env.SOUND_BASE!).origin)external.push(url)});
 await page.goto(process.env.SOUND_BASE!);
 await page.getByRole('button',{name:'Access'}).waitFor();
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.getByRole('button',{name:'Prepare offline'}).click();
 await expect(page.locator('#offline-status')).toHaveText('Ready offline');
 await page.getByRole('button',{name:'Close'}).click();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker?.controller)).toBe(true);
 await expect(external).toHaveLength(0);
 await context.setOffline(true);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker?.controller)).toBe(true);
 const cachedWorkerAsset=await page.evaluate(async()=>{try{return (await fetch(new URL('vision/vision_bundle.js',document.baseURI))).ok}catch{return false}});
 expect(cachedWorkerAsset).toBe(true);
 await expect(page.locator('#graph-mode-toggle')).toBeAttached();
 await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.getByText('Function, bounds and CSV settings').click();
 const expected:Record<string,string>={Parabola:'f(x) = -4.000',Sine:'f(x) = 0.000',Cubic:'f(x) = 0.000','Two curves':'g(x) = 3.000'};
 for(const name of ['Parabola','Sine','Cubic','Two curves']){
  await page.getByLabel('Example').selectOption({label:name});
  await expect(page.locator('#graph-error')).toBeHidden();
  await expect(page.locator('#graph-value')).toContainText(expected[name],{timeout:15000});
  await expect(page.locator('#graph-points')).toContainText(name==='Two curves'?'intersection':'root');
 }
 const faceRequestsBefore=modelRequests.filter(url=>url.endsWith('/vision/face_landmarker.task')).length;
 await page.context().grantPermissions(['camera']);
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Face unavailable',{timeout:20000});
 expect(external).toHaveLength(0);
 expect(modelRequests.filter(url=>url.endsWith('/vision/face_landmarker.task')).length).toBeGreaterThan(faceRequestsBefore);
 await expect(external).toHaveLength(0);
});
