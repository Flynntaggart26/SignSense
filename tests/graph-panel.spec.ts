import {test,expect} from '@playwright/test';
test('imports local CSV and exposes an approximate root in text',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration',exact:true}).click();
 await page.locator('#graph-csv').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('x,y\n0,1\n1,-1')});
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await expect(page.locator('#graph-points')).toContainText('root');
});
test('graph has equivalent text navigation and keeps last valid plot on invalid edit',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Graph exploration',exact:true}).click();
 const slider=page.getByRole('slider',{name:'X position'});await expect(page.locator('#graph-value')).toContainText('f(x) = -4.000',{timeout:15000});await expect(slider).toHaveValue('0');
 await page.getByRole('button',{name:'Next point',exact:true}).click();await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(2,4);
 await page.getByText('Function, bounds and CSV settings').click();
 await page.locator('#graph-f').fill('x +');await page.getByRole('button',{name:'Plot',exact:true}).click();
 await expect(page.locator('#graph-error')).toBeVisible();await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(2,4);
 await expect(page.locator('#graph-points')).toContainText('min');await expect(page.locator('#graph-points')).toContainText('root');
});
