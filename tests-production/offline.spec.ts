import {test,expect} from '@playwright/test';

test('production app shell, manifest and handout load offline through the service worker',async({page,context},testInfo)=>{
  test.setTimeout(90000);
  const origin=new URL(testInfo.project.use.baseURL!).origin;
  const external:string[]=[];
  const pageErrors:string[]=[];
  const consoleErrors:string[]=[];
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('console',message=>{
    if(message.type()==='error')consoleErrors.push(`${message.text()} @ ${message.location().url}`);
  });
  context.on('request',request=>{
    if(new URL(request.url()).origin!==origin)external.push(request.url());
  });

  await page.goto('./');
  await page.getByRole('button',{name:'Accessibility'}).waitFor({timeout:20000});
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href',/manifest\.webmanifest$/);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href',/icons\/icon\.svg$/);
  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
    const response=await fetch(link.href);
    return {status:response.status,json:await response.json() as {name:string;start_url:string;display:string;icons:Array<{src:string;sizes:string}>}};
  });
  expect(manifest.status).toBe(200);
  expect(manifest.json.name).toContain('SignSense');
  expect(manifest.json.display).toBe('standalone');
  expect(manifest.json.icons.map(icon=>icon.sizes)).toEqual(expect.arrayContaining(['192x192','512x512']));
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  const ready=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.ready;
    const active=registration.active;
    return {scope:registration.scope,state:active?.state};
  });
  expect(new URL(ready.scope).pathname.endsWith('/')).toBe(true);
  expect(ready.state).toBe('activated');
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  // Wait for PDF to load
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    return reader && (reader.querySelector('.pdf-page[data-rendered=true]') || reader.querySelector('.text-lines p'));
  }, {}, {timeout: 20000});
  await expect(page.locator('#reader .pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  const caches=await page.evaluate(async()=>{
    const names=await caches.keys();
    const shell=names.find(name=>name.startsWith('signsense-shell-'));
    if(!shell)return {names,entries:[] as string[]};
    const cache=await caches.open(shell);
    return {names,entries:(await cache.keys()).map(request=>new URL(request.url).pathname)};
  });
  expect(caches.names.some(name=>name.startsWith('signsense-shell-'))).toBe(true);
  expect(caches.entries.some(path=>path.includes('/demo/notes.pdf'))).toBe(true);
  expect(caches.entries.some(path=>path.includes('/tts/')||path.includes('/vision/'))).toBe(false);
  expect(caches.entries.some(path=>path.includes('/assets/ort-wasm'))).toBe(false);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#reader .pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  // The precached lecture video answers byte-range requests offline too.
  await expect.poll(()=>page.locator('video.lesson').evaluate(video=>(video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
  await page.getByRole('button',{name:'Accessibility'}).click();
  await expect(page.locator('#a11y-title')).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(external).toHaveLength(0);
});
