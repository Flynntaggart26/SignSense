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
 expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(0);
});
