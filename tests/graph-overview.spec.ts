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

