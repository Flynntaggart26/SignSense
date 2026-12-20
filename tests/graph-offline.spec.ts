import {test,expect} from '@playwright/test';

test('production graph examples remain local and load offline',async({page,context})=>{
 test.skip(!process.env.SOUND_BASE,'Set SOUND_BASE to a fresh production preview URL.');
 const external:string[]=[];
 page.on('request',request=>{if(new URL(request.url()).origin!==new URL(process.env.SOUND_BASE!).origin)external.push(request.url())});
 await page.goto(process.env.SOUND_BASE!);
 await page.getByRole('button',{name:'Access'}).waitFor();
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.getByRole('button',{name:'Prepare offline'}).click();
 await expect(page.locator('#offline-status')).toHaveText('Ready offline');
 await page.getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
 for(const name of ['Parabola','Sine','Cubic','Two curves']){
  await page.getByLabel('Example').selectOption({label:name});
  await expect(page.locator('#graph-error')).toBeHidden();
  await expect(page.locator('#graph-value')).toContainText('f(x)');
 }
 await page.keyboard.press('m');
 await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker?.controller)).toBe(true);
 await expect(external).toHaveLength(0);
 await context.setOffline(true);
 await page.reload();
 await expect(page.locator('#graph-mode-toggle')).toBeAttached();
 await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
 await expect(page.locator('#graph-value')).toContainText('f(x)');
});
