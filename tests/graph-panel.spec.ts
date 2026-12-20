import {test,expect} from '@playwright/test';
test('graph has equivalent text navigation and keeps last valid plot on invalid edit',async({page})=>{
 await page.goto('./');await page.keyboard.press('m');
 const slider=page.getByRole('slider',{name:'X position'});await expect(page.locator('#graph-value')).toContainText('f(x)');await expect(slider).toHaveValue('0');
 await page.getByRole('button',{name:'Next point',exact:true}).click();await expect(slider).toHaveValue('2');
 await page.locator('#graph-f').fill('x=');await page.getByRole('button',{name:'Plot',exact:true}).click();
 await expect(page.locator('#graph-error')).toBeVisible();await expect(slider).toHaveValue('2');
 await expect(page.locator('#graph-summary')).toContainText('minimum');await expect(page.locator('#graph-points')).toContainText('root');
});
