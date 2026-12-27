import {test,expect} from '@playwright/test';
test('study without camera',async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]')).toHaveCount(2);await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);await expect(page.locator('#flip')).toBeHidden();await expect(page.locator('#mark')).toBeVisible();await page.keyboard.press('ArrowDown');await page.keyboard.press('h');await expect(page.locator('mark')).toHaveCount(1);await page.locator('.tab[data-tab="Cards"]').click();await expect(page.locator('#flip')).toBeVisible();await expect(page.locator('#mark')).toBeHidden();await page.keyboard.press('f');await expect(page.getByText('Ankara',{exact:true})).toBeVisible();await page.locator('.tab[data-tab="Lecture"]').click();await expect(page.locator('.actions #back')).toBeHidden();await expect(page.locator('.actions #next')).toBeHidden();await expect(page.locator('.actions #flip')).toContainText('Play / pause');await page.keyboard.press('f');await expect(page.locator('video.lesson')).toHaveJSProperty('paused',false);await expect(page.locator('.actions #flip')).toContainText('Pause');});
test('scan',async({page})=>{await page.goto('./');await page.locator('input[accept=".pdf"]').setInputFiles('tests/scan.pdf');await expect(page.getByText('Image-only page')).toBeVisible();await expect(page.getByRole('button',{name:'Highlight passage',exact:true})).toBeDisabled();await page.keyboard.press('ArrowDown');await expect(page.locator('#reader')).not.toHaveJSProperty('scrollTop',0);});
test('restores a selected PDF after a cached pagehide and pageshow',async({page})=>{await page.goto('./');await expect(page.locator('#reader .pdf-page').first()).toBeVisible();await page.locator('input[accept=".pdf"]').setInputFiles('tests/scan.pdf');await expect(page.getByText('Image-only page')).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await expect(page.locator('#reader .pdf-page')).toHaveCount(0);await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await expect(page.getByText('Image-only page')).toBeVisible();await expect(page.locator('#reader .pdf-page').first()).toBeVisible();});


test('steps through text, a scan and text in both directions', async ({page}) => {
  await page.goto('./');
  await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf');
  const current = page.locator('#reader .focused');
  const highlight = page.getByRole('button', {name:'Highlight passage',exact:true});
  await expect(current).toHaveText('Before scan');
  await page.keyboard.press('h');
  await page.keyboard.press('ArrowDown');
  await expect(current).toHaveAttribute('data-page', '2');
  await expect(current).toHaveAttribute('data-rendered', 'true');
  await expect(current).toBeInViewport();
  await expect(highlight).toBeDisabled();
  await page.keyboard.press('h');
  await expect(page.locator('mark')).toHaveText('Before scan');
  for(let i=0;i<50 && await current.getAttribute('data-page')==='2';i++) await page.keyboard.press('ArrowDown');
  await expect(current).toHaveText('After scan');
  await expect(highlight).toBeEnabled();
  await page.keyboard.press('h');
  await expect(page.locator('mark')).toHaveCount(2);
  await page.keyboard.press('ArrowUp');
  await expect(current).toHaveAttribute('data-page', '2');
  await expect(highlight).toBeDisabled();
  for(let i=0;i<50 && await current.getAttribute('data-page')==='2';i++) await page.keyboard.press('ArrowUp');
  await expect(current).toHaveText('Before scan');
  await expect(highlight).toBeEnabled();
});

test('keeps reader, workspace navigation and actions inside desktop and mobile viewports', async ({page}) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('./');
  await expect(page.locator('#reader .pdf-page[data-rendered="true"]').first()).toBeVisible();
  const desktop = await page.evaluate(() => ({
    actionsBottom:document.querySelector('.actions')!.getBoundingClientRect().bottom,
    height:innerHeight
  }));
  expect(desktop.actionsBottom).toBeLessThanOrEqual(desktop.height);
  await page.setViewportSize({width:390,height:844});
  for (const name of ['Handout','Cards','Lecture']) await expect(page.getByRole('button',{name:new RegExp(name)})).toBeVisible();
  const mobile = await page.evaluate(() => {
    const reader=document.querySelector('#reader')!,canvas=document.querySelector('#reader .pdf-page')!;
    const r=reader.getBoundingClientRect(),c=canvas.getBoundingClientRect();
    return {readerRight:r.right,canvasRight:c.right,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth};
  });
  expect(mobile.canvasRight).toBeLessThanOrEqual(mobile.readerRight+1);
  expect(mobile.documentWidth).toBeLessThanOrEqual(mobile.viewport);
});
