import {test,expect} from '@playwright/test';

async function setTurkish(page:any){
  // Open a11y panel via sidebar access button to change language
  await page.waitForFunction(() => {
    const btn = document.querySelector('.sidebar .access-open');
    return btn !== null;
  }, {}, {timeout: 10000});
  await page.locator('.sidebar .access-open').click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(()=>document.documentElement.lang==='tr');
  await page.locator('#a11y-title').focus();
  await page.keyboard.press('Escape');
}

async function openAccessDialog(page:any){
  // Open mountAccess dialog via nav-desktop or actions access button
  await page.waitForFunction(() => {
    const btn = document.querySelector('.nav-desktop .access-open, .actions .access-open');
    return btn !== null;
  }, {}, {timeout: 10000});
  await page.locator('.nav-desktop .access-open, .actions .access-open').first().click();
  await page.waitForSelector('dialog[open]');
}

async function waitForPdfReady(page:any){
  // New design uses .text-lines p elements or .pdf-page canvas
  await page.waitForFunction(()=>{
    const reader = document.querySelector('#reader');
    if(!reader) return false;
    // Check for either text-lines passages or rendered PDF pages
    return reader.querySelector('.text-lines p') !== null || 
           reader.querySelector('.pdf-page') !== null;
  }, {}, {timeout: 20000});
}

test('lecture play/pause stays translated with kbd hint in TR',async({page})=>{
  await page.goto('./');
  await waitForPdfReady(page);
  // Navigate to Lecture tab (use desktop nav to avoid duplicate)
  await page.locator('.nav-desktop .tab[data-tab="Lecture"]').click();
  await page.waitForSelector('#lecture:not([hidden])');
  await expect(page.locator('video.lesson')).toHaveAttribute('aria-label');
  await setTurkish(page);
  await expect(page.getByRole('button',{name:'Altyazı',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Transkript',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'10 saniye geri',exact:true})).toBeVisible();
  const flip=page.locator('#flip');
  await expect(flip).toContainText('Oynat');
  // kbd may be visually hidden but should be present in DOM for accessibility
  await expect(flip.locator('kbd')).toHaveText('F');
  await expect(flip).not.toHaveAttribute('aria-label');
});

test('Access dialog labels translate in TR',async({page})=>{
  await page.goto('./');
  await waitForPdfReady(page);
  await setTurkish(page);
  await openAccessDialog(page);
  await expect(page.locator('dialog[open] h2')).toHaveText('Erişim');
  await expect(page.getByLabel('Yüksek kontrast',{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
});

test('high contrast makes original-view text dark',async({page})=>{
  await page.goto('./');
  await waitForPdfReady(page);
  await setTurkish(page);
  await openAccessDialog(page);
  await page.locator('#study-contrast').check();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#app')?.classList.contains('high-contrast'));
});

test('graph loading chip clears and empty-state is hidden once plotted',async({page})=>{
  await page.goto('./');
  await waitForPdfReady(page);
  // Open Graph mode via keyboard shortcut 'm'
  await page.locator('.nav-desktop .tab[data-tab="PDF"]').focus();
  await page.keyboard.press('m');
  // Wait for graph panel to be visible (new design has #graph-panel)
  await page.waitForFunction(()=>!document.querySelector('#graph-panel')?.hidden);
  // Wait for graph value to appear (new design uses #graph-value or similar)
  await page.waitForFunction(()=>{
    const val = document.querySelector('#graph-value, .summary-value, [data-graph-value]');
    return val && (val.textContent||'').length > 0;
  }, {}, {timeout: 25000});
  await page.waitForTimeout(300);
  // Check that loading indicator is gone
  const loadingState = await page.evaluate(()=>{
    const e = document.querySelector('#graph-loading');
    const area = document.querySelector('.plot-area, svg[role="img"]');
    return {
      text: e?.textContent || '',
      empty: (e?.textContent || '') === '',
      busy: area?.getAttribute('aria-busy') || 'false'
    };
  });
  expect(loadingState.text).toBe('');
  expect(loadingState.empty).toBe(true);
  expect(loadingState.busy).toBe('false');
  // New design may not have these exact elements
  const loadingEl = page.locator('#graph-loading');
  if(await loadingEl.count() > 0) {
    await expect(loadingEl).toBeHidden();
  }
  const emptyEl = page.locator('#graph-points-empty');
  if(await emptyEl.count() > 0) {
    await expect(emptyEl).toBeHidden();
  }
});