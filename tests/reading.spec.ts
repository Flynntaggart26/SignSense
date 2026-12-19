import {test,expect} from '@playwright/test';
test.beforeEach(async ({page}) => { await page.goto('./'); await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible() });
test('reflow retains place and mixed pages',async({page})=>{
  await page.setViewportSize({width:320,height:640})
  const old=await page.locator('#reader [aria-current=true]').getAttribute('data-passage')
  await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf')
  await expect(page.locator('#reader [aria-current=true]')).not.toHaveAttribute('data-passage',old!)
  const current=page.locator('#reader [aria-current=true]')
  await expect(current).toHaveAttribute('data-page','1')
  await page.getByRole('button',{name:'Reading view'}).click()
  const id=await current.getAttribute('data-passage')
  await page.getByLabel('Text size').selectOption('200')
  await expect(current).toHaveAttribute('data-passage',id!)
  expect(await page.locator('#reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
  for(const [key,target] of [['next','2'],['next','3'],['back','2'],['back','1']]){
    for(let i=0;i<50 && await current.getAttribute('data-page')!==target;i++)
      await page.locator('#'+key).click()
    await expect(current).toHaveAttribute('data-page',target)
    if(target==='2') await expect(page.locator('#mark')).toBeDisabled()
  }
})

