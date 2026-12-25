import {expect,test} from '@playwright/test';

test('visible editor responds to typing, curve selection and Enter',async({page})=>{
 // An edit can start a fresh worker (15 s startup plus 2 s analysis).
 const graph = expect.configure({ timeout: 18000 });
 await page.goto('./');
 await page.click('#graph-mode-toggle');
 await graph(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await expect(page.locator('#graph-voice')).toBeVisible();
 await page.selectOption('#graph-curve','g');
 await expect(page.locator('#graph-g')).toBeFocused();
 await page.fill('#graph-f','y = x² - 3');
 await page.fill('#graph-g','g(x) = 2x + 1');
 await graph(page.locator('#graph-value')).toContainText('f(x) = -3.000 · g(x) = 1.000');
 await page.selectOption('#graph-curve','g');
 await expect(page.locator('#graph-curve')).toHaveValue('g');
 await page.fill('#graph-g','2x + 2');
 await page.press('#graph-g','Enter');
 await graph(page.locator('#graph-value')).toContainText('g(x) = 2.000');
 await page.click('#graph-settings-menu');
 await expect(page.locator('#graph-xmin')).toBeVisible();
});
