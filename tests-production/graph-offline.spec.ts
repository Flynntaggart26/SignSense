import {test,expect} from '@playwright/test';

test('production graph examples stay local and lazy graph tools work offline',async({page,context},testInfo)=>{
  test.setTimeout(120000);
  const origin=new URL(testInfo.project.use.baseURL!).origin;
  const external:string[]=[];
  const modelRequests:string[]=[];
  const pageRequests:string[]=[];
  const pageErrors:string[]=[];
  const consoleErrors:string[]=[];
  page.on('request',request=>{
    const url=request.url();
    pageRequests.push(url);
    if(url.includes('/vision/'))modelRequests.push(url);
  });
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('console',message=>{
    if(message.type()!=='error')return;
    // MediaPipe logs this informational benchmark line at error level.
    if(message.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')return;
    consoleErrors.push(`${message.text()} @ ${message.location().url}`);
  });
  context.on('request',request=>{
    if(new URL(request.url()).origin!==origin)external.push(request.url());
  });

  await page.goto('./');
  await page.getByRole('button',{name:'Access',exact:true}).waitFor();
  await expect(page.locator('#graph-mode-toggle')).toBeAttached();
  expect(pageRequests.some(url=>url.includes('GraphModePanel'))).toBe(false);
  expect(pageRequests.some(url=>url.includes('analysis.worker'))).toBe(false);

  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:15000}).toBe(true);
  const cached=await page.evaluate(async()=>{
    const names=await caches.keys();
    const shell=names.find(name=>name.startsWith('signsense-shell-'));
    if(!shell)return [] as string[];
    const cache=await caches.open(shell);
    return (await cache.keys()).map(request=>new URL(request.url).pathname);
  });
  expect(cached.some(path=>/\/assets\/GraphModePanel-[^/]+\.js$/.test(path))).toBe(true);
  expect(cached.some(path=>/\/assets\/GraphModePanel-[^/]+\.css$/.test(path))).toBe(true);
  expect(cached.some(path=>/\/assets\/analysis\.worker-[^/]+\.js$/.test(path))).toBe(true);
  expect(cached.some(path=>path.includes('/assets/ort-wasm'))).toBe(false);

  await page.getByRole('button',{name:'Graph exploration'}).click();
  await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
  await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
  expect(pageRequests.some(url=>url.includes('GraphModePanel'))).toBe(true);
  expect(pageRequests.some(url=>url.includes('analysis.worker'))).toBe(true);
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

  // Reload with the network disabled: the shell, lazy graph panel and analysis
  // worker must all come from the service worker cache.
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Access',exact:true}).waitFor({timeout:20000});
  // Wait for PDF to load
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  await expect(page.locator('#reader .pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await page.getByRole('button',{name:'Graph exploration'}).click();
  await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
  await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:20000});
  await page.getByText('Function, bounds and CSV settings').click();
  await page.getByLabel('Example').selectOption({label:'Sine'});
  await expect(page.locator('#graph-error')).toBeHidden();
  await expect(page.locator('#graph-value')).toContainText('f(x) = 0.000',{timeout:20000});
  await expect(page.locator('#graph-points')).toContainText('root');

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(external).toHaveLength(0);
});
