import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible()});
test('browser shortcuts and opt-out',async({page})=>{
 const canceled=await page.evaluate(()=>[{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{repeat:true}].map(init=>!document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'h',bubbles:true,cancelable:true,...init}))));
 expect(canceled).toEqual([false,false,false,false,false]);
 const open=page.getByRole('button',{name:'Access',exact:true});await open.click();await page.getByLabel('Study shortcuts').uncheck();await page.keyboard.press('Escape');await expect(open).toBeFocused();await page.keyboard.press('h');await expect(page.locator('#reader mark')).toHaveCount(0);
});
