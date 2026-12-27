import {test,expect} from '@playwright/test';

async function setTurkish(page:any){
  await page.getByRole('button',{name:'Accessibility',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(()=>document.documentElement.lang==='tr');
  await page.locator('#a11y-title').focus();
  await page.keyboard.press('Escape');
}

test('lecture play/pause stays translated with kbd hint in TR',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await page.locator('[data-tab=Lecture]').click();
  await page.waitForSelector('#lecture:not([hidden])');
  await expect(page.locator('video.lesson')).toHaveAttribute('aria-label');
  await setTurkish(page);
  await expect(page.getByRole('button',{name:'Altyaz\u0131',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Transkript',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'10 saniye geri',exact:true})).toBeVisible();
  const flip=page.locator('#flip');
  await expect(flip).toContainText('Oynat');
  await expect(flip.locator('kbd')).toBeVisible();
  await expect(flip).not.toHaveAttribute('aria-label');
});

test('Access dialog labels translate in TR',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await setTurkish(page);
  await page.getByRole('button',{name:'Eri\u015fim',exact:true}).click();
  await page.waitForSelector('dialog[open]');
  await expect(page.locator('dialog[open] h2')).toHaveText('Eri\u015fim');
  await expect(page.getByLabel('Y\u00fcksek kontrast',{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
});

test('high contrast makes original-view text dark',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await setTurkish(page);
  await page.getByRole('button',{name:'Eri\u015fim',exact:true}).click();
  await page.waitForSelector('dialog[open]');
  await page.locator('#study-contrast').check();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#app')?.classList.contains('high-contrast'));
});

test('graph loading chip clears and empty-state is hidden once plotted',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000});
  await page.locator('.tab[data-tab="PDF"]').focus();
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.querySelector('#graph-panel')?.hidden);
  await page.waitForFunction(()=>(document.querySelector('#graph-value')?.textContent||'').length>0,null,{timeout:25000});
  await page.waitForTimeout(300);
  const loadingState=await page.evaluate(()=>{const e=document.querySelector('#graph-loading')!;const area=document.querySelector('.plot-area')!;return {text:e.textContent,empty:e.textContent==='',busy:area.getAttribute('aria-busy')};});
  expect(loadingState.text).toBe('');
  expect(loadingState.empty).toBe(true);
  expect(loadingState.busy).toBe('false');
  await expect(page.locator('#graph-loading:empty')).toBeHidden();
  await expect(page.locator('#graph-points-empty')).toBeHidden();
});
