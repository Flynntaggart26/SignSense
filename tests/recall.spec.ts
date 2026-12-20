import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();});
test('save, recall and return to a highlighted source',async({page})=>{
 const active=page.locator('#reader [aria-current=true]');const id=await active.getAttribute('data-passage');const answer=(await active.innerText()).trim();
 await page.locator('#mark').click();await page.getByRole('button',{name:'Saved passages',exact:true}).click();await page.getByRole('button',{name:'Make card',exact:true}).click();
 await page.getByRole('button',{name:'Save card',exact:true}).click();await expect(page.locator('#card-text')).toContainText('page 1');
 await page.locator('.tab[data-tab="Cards"]').click();await page.locator('#cards').getByRole('button',{name:/Flip/}).click();await expect(page.locator('#cards #card-text')).toHaveText(answer);
 await page.locator('#cards').getByRole('button',{name:'Return to source',exact:true}).click();await expect(active).toHaveAttribute('data-passage',id!);
});
test('cancel editor and keep sample cards separate',async({page})=>{
 await page.locator('#mark').click();await page.getByRole('button',{name:'Saved passages',exact:true}).click();await page.getByRole('button',{name:'Make card',exact:true}).click();
 await page.getByLabel('Question').fill('');await page.getByRole('button',{name:'Save card',exact:true}).click();await expect(page.getByText('Enter a question and answer.')).toBeVisible();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.locator('.tab[data-tab="Cards"]').click();await page.locator('#cards').getByRole('button',{name:'Sample cards',exact:true}).click();await expect(page.locator('#cards #card-text')).toHaveText('What is the capital of Türkiye?');
 await page.locator('#cards').getByRole('button',{name:'My cards',exact:true}).click();await expect(page.locator('#cards #card-text')).toContainText('page 1');
});
