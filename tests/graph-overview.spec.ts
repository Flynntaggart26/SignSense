import {test,expect} from '@playwright/test';
test('R5 explain, preserve, jump',async({page})=>{
 await page.goto('./');await page.keyboard.press('m');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.click('#graph-play');await page.click('#overview-open');
 await expect(page.locator('#graph-stop')).toBeDisabled();
 const body=page.locator('#overview-body');
 await expect(body).toBeFocused();await expect(body).toContainText('falling');
 await expect(body).toContainText('rising');const before=await body.innerText();
 await page.locator('.graph-form summary').click();
 await page.fill('#graph-f','x +');await page.click('#graph-plot');
 await expect(page.locator('#graph-error')).toBeVisible({timeout:18000});
 await expect(page.locator('#graph-error')).not.toContainText('timed out');
 expect(await body.innerText()).toBe(before);
 await body.getByRole('button',{name:'Root at x -2.000'}).press('Enter');
 await expect(page.locator('#graph-x')).toBeFocused();
 expect(Number(await page.inputValue('#graph-x'))).toBeCloseTo(-2,3);
});

test('CSV replaces the active g curve in the overview',async({page})=>{
 await page.goto('./');await page.click('#graph-mode-toggle');
 await page.getByRole('button',{name:'Two curves',exact:true}).click();
 const curve=page.locator('#graph-curve');
 await expect(curve).toBeEnabled({timeout:18000});
 await curve.selectOption('g');
 await page.click('#overview-open');
 await expect(page.locator('#overview-count')).toContainText('g(x)');
 await page.locator('#graph-csv').setInputFiles({name:'line.csv',mimeType:'text/csv',buffer:Buffer.from('x,y\n0,1\n1,-1')});
 await expect(page.locator('#graph-expression')).toContainText('CSV data',{timeout:18000});
 expect.soft(await curve.inputValue()).toBe('f');
 await expect(curve).toBeDisabled({timeout:1500});
 await expect(page.locator('#overview-count')).toContainText('f(x)');
 await expect(page.locator('#overview-body')).toContainText('falling');
});
