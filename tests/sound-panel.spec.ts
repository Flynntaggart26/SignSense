import {test,expect} from '@playwright/test';

test('no vibration and no microphone',async({page})=>{
 await page.addInitScript(()=>{
   Reflect.set(window,'micCalls',0);
   Object.defineProperty(navigator,'vibrate',{value:undefined});
   navigator.mediaDevices.getUserMedia=async()=>{Reflect.set(window,'micCalls',1);throw Error('unexpected mic');};
 });
 await page.goto('./');
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 const b=page.getByRole('button',{name:'Try an alert'});
 await b.click();
 await expect(page.locator('#sound-alert')).toContainText('Simulation');
 await expect(page.locator('#sound-alert')).toContainText('Possible doorbell');
 await expect(page.getByText('Visual alerts only')).toBeVisible();
 await expect(b).toBeFocused();
 await page.getByRole('button',{name:'Dismiss'}).click();await b.click();await expect(page.locator('#sound-alert')).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(0);
});

test('live categories require an opt-in trial and Stop stays outside collapsed settings',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 const start=page.getByRole('button',{name:'Start listening'});
 await expect(start).toBeDisabled();
 await page.locator('#sound-dev-trial').check();await expect(start).toBeEnabled();
 await page.locator('.sound-category[value="bell"]').uncheck();
 await expect(page.locator('.sound-category:checked')).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Close sound alerts'})).toBeVisible();
 await expect(start).toBeVisible();
 await expect(page.locator('#sound-state')).toHaveText('Microphone off');
});

test('idle sound panel can close and reopen without affecting study',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.getByRole('button',{name:'Close sound alerts'}).click();
 await expect(page.locator('.sound-panel')).toBeHidden();
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await expect(page.locator('.sound-panel')).toBeVisible();
 await expect(page.locator('#sound-state')).toHaveText('Microphone off');
});
