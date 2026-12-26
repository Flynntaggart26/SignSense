import {test,expect} from '@playwright/test';
test('graph scan is explicit, lasts 3500ms and can be stopped',async({page})=>{
 test.setTimeout(60000);
 await page.goto('./');await page.keyboard.press('m');
 await expect(page.getByRole('button',{name:'Play graph'})).toBeEnabled();await expect(page.getByRole('slider',{name:'X position'})).toHaveValue('0');
 await page.getByRole('button',{name:'Play graph'}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();
 await page.waitForTimeout(3600);await expect.poll(async()=>Number(await page.getByRole('slider',{name:'X position'}).inputValue())).toBeCloseTo(4,1);
 await page.getByRole('button',{name:'Play graph'}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();await page.waitForTimeout(400);
 await page.getByRole('button',{name:'Stop'}).click();const stopped=await page.getByRole('slider',{name:'X position'}).inputValue();
 await page.waitForTimeout(500);await expect(page.getByRole('slider',{name:'X position'})).toHaveValue(stopped);
 await page.keyboard.press('m');await expect(page.locator('#reader')).toBeVisible();
});

test('direct canvas movement stops graph playback',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration',exact:true}).click();
 await expect(page.getByRole('button',{name:'Play graph'})).toBeEnabled();
 await page.getByRole('button',{name:'Play graph'}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();
 const canvas=page.locator('#graph-canvas');const box=await canvas.boundingBox();expect(box).not.toBeNull();
 await canvas.click({position:{x:box!.width/2,y:box!.height/2}});
 await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled();
 const slider=page.getByRole('slider',{name:'X position'});const chosen=await slider.inputValue();
 await page.waitForTimeout(500);await expect(slider).toHaveValue(chosen);
});

test('sweep duration options keep 3500ms as the default',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();
 const sweep=page.locator('#graph-sweep');
 await expect(sweep).toHaveValue('3500');
 expect(await sweep.locator('option').evaluateAll(options=>options.map(option=>(option as HTMLOptionElement).value))).toEqual(['2000','3500','5000']);
 await expect(sweep.locator('option:checked')).toHaveText('3.5 seconds');
});

test('keyboard and point navigation stop graph playback',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration'}).click();
 await expect(page.getByRole('button',{name:'Play graph'})).toBeEnabled();
 await page.getByRole('button',{name:'Play graph'}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();
 await page.getByRole('button',{name:'Next point',exact:true}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled();
 await page.getByRole('button',{name:'Play graph'}).click();await expect(page.getByRole('button',{name:'Stop'})).toBeEnabled();
 const slider=page.getByRole('slider',{name:'X position'});await slider.focus();await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('button',{name:'Stop'})).toBeDisabled();
});
