import {test,expect} from '@playwright/test';
test('graph toggle stays in reading mode during a running demo',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Start demo'}).click();
 await expect(page.locator('#tour-stop')).toBeVisible();await page.keyboard.press('m');
 await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
 await page.getByRole('button',{name:'Stop preview'}).click();
});
test('one owner, same reader',async({page})=>{
 await page.goto('./');
 const step=page.locator('#reader [aria-current=true]');
 const id=await step.getAttribute('data-passage');
 await expect(page.locator('#reader [data-passage]').nth(1)).toBeAttached();
 await page.keyboard.press('h');
 for(let i=0;i<3;i++){
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
  await page.keyboard.press('ArrowDown');
  await page.locator('#graph-panel h2').focus();
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
  await expect(step).toHaveAttribute('data-passage',id!);
  await expect(page.locator('#reader mark')).toHaveCount(1);
 }
 const second=await page.locator('#reader [data-passage]').nth(1).getAttribute('data-passage');
 await page.keyboard.press('ArrowDown');
 await expect(step).toHaveAttribute('data-passage',second!);
});
