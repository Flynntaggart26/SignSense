import {test,expect} from '@playwright/test';
import {installMic} from './fixtures/sound-stream';

test('real worker, fake mic, preserved study',async({page})=>{
 test.setTimeout(150000);
 await installMic(page);await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();await page.locator('#mark').click();
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.locator('#sound-dev-trial').check();
 await page.getByRole('button',{name:'Start listening'}).click();
 await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:120000});
 await page.getByRole('button',{name:'Collapse settings'}).click();
 await expect(page.locator('.sound-panel')).toBeVisible();await expect(page.getByRole('button',{name:'Stop listening'})).toBeVisible();
 await page.getByRole('button',{name:'Stop listening'}).click();
 await expect(page.locator('#sound-state')).toHaveText('Stopped');
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(1);
});
