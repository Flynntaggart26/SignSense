import {test,expect} from '@playwright/test';
test('camera denial keeps manual graph navigation available',async({page})=>{
 await page.goto('./');
 await page.evaluate(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{throw new DOMException('Denied','NotAllowedError')}})});
 await page.keyboard.press('m');
 await page.getByRole('button',{name:'Enable head control'}).click();
 await expect(page.locator('#graph-head-status')).toContainText('Camera unavailable');
 const x=page.getByRole('slider',{name:'X position'});
 await x.press('ArrowRight');
 expect(Number(await x.inputValue())).toBeCloseTo(0.08,5);
 await page.locator('#graph-title').focus();await page.keyboard.press('m');
 await expect(page.locator('#reader')).toBeVisible();
});
