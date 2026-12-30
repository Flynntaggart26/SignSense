import {test,expect} from '@playwright/test';

test('production app shell, manifest and handout load offline through the service worker',async({page,context})=>{
  test.skip(!process.env.OFFLINE_BASE,'Set OFFLINE_BASE to a fresh production preview URL.');
  test.setTimeout(90000);
  const base=process.env.OFFLINE_BASE!;
  const origin=new URL(base).origin;
  const external:string[]=[];
  context.on('request',request=>{if(new URL(request.url()).origin!==origin)external.push(request.url());});
  await page.goto(base);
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
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#reader .pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await page.getByRole('button',{name:'Accessibility'}).click();
  await expect(page.locator('#a11y-title')).toBeVisible();
  expect(external).toHaveLength(0);
});
