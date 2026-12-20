import {test,expect} from '@playwright/test';
import {installMic} from './fixtures/sound-stream';
test('verified installation works with browser offline',async({page,context})=>{
 test.setTimeout(150000);
 if(!process.env.SOUND_BASE){test.skip(true,'Set SOUND_BASE to a fresh production preview URL.');return;}
 await installMic(page);await page.goto(process.env.SOUND_BASE);
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.getByRole('button',{name:'Prepare offline'}).click();
 await expect(page.locator('#offline-status')).toHaveText('Ready offline');
 await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);await context.setOffline(true);await page.reload();
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.locator('#sound-dev-trial').check();
 await page.getByRole('button',{name:'Start listening'}).click();
 await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:20000});
});
