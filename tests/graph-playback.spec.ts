import {test,expect} from '@playwright/test';
test('graph scan is explicit, lasts 3500ms and can be stopped',async({page})=>{
 await page.goto('./');await page.keyboard.press('m');await page.clock.install();
 await expect(page.getByRole('slider',{name:'X position'})).toHaveValue('0');
 await page.getByRole('button',{name:'Play graph'}).click();
 await page.clock.runFor(1750);await expect(page.getByRole('slider',{name:'X position'})).toHaveValue(/0/);
 await page.clock.runFor(1800);await expect(page.getByRole('slider',{name:'X position'})).toHaveValue('4');
 await page.getByRole('button',{name:'Play graph'}).click();await page.clock.runFor(400);
 await page.getByRole('button',{name:'Stop'}).click();const stopped=await page.getByRole('slider',{name:'X position'}).inputValue();
 await page.clock.runFor(500);await expect(page.getByRole('slider',{name:'X position'})).toHaveValue(stopped);
 await page.keyboard.press('m');await expect(page.locator('#reader')).toBeVisible();
});
