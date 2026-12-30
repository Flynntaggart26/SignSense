import {test,expect} from '@playwright/test';

test('graph panel and analysis worker load only after graph mode opens',async({page})=>{
 const requests:string[]=[];
 page.on('request',request=>{requests.push(request.url());});
 await page.goto('./');
 await expect(page.locator('#reader .pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
 expect(requests.some(url=>url.includes('GraphModePanel'))).toBe(false);
 expect(requests.some(url=>url.includes('analysis.worker'))).toBe(false);
 await page.getByRole('button',{name:'Graph exploration',exact:true}).click();
 await expect(page.locator('#graph-value')).toContainText('f(x)');
 expect(requests.some(url=>url.includes('GraphModePanel'))).toBe(true);
 expect(requests.some(url=>url.includes('analysis.worker'))).toBe(true);
});
