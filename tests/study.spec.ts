import {test,expect} from '@playwright/test';
test('study without camera',async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]')).toHaveCount(2);await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);await page.keyboard.press('ArrowDown');await page.keyboard.press('h');await expect(page.locator('mark')).toHaveCount(1);await page.getByText('Cards',{exact:true}).click();await page.keyboard.press('f');await expect(page.getByText('Ankara',{exact:true})).toBeVisible();await page.getByText('Lecture',{exact:true}).click();await page.keyboard.press('f');await expect(page.locator('video.lesson')).toHaveJSProperty('paused',false);});
test('scan',async({page})=>{await page.goto('./');await page.locator('input[accept=".pdf"]').setInputFiles('tests/scan.pdf');await expect(page.getByText('Image-only page')).toBeVisible();await expect(page.getByRole('button',{name:'Highlight'})).toBeDisabled();await page.keyboard.press('ArrowDown');await expect(page.locator('#reader')).not.toHaveJSProperty('scrollTop',0);});
test('restores a selected PDF after a cached pagehide and pageshow',async({page})=>{await page.goto('./');await expect(page.locator('#reader .pdf-page').first()).toBeVisible();await page.locator('input[accept=".pdf"]').setInputFiles('tests/scan.pdf');await expect(page.getByText('Image-only page')).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await expect(page.locator('#reader .pdf-page')).toHaveCount(0);await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await expect(page.getByText('Image-only page')).toBeVisible();await expect(page.locator('#reader .pdf-page').first()).toBeVisible();});


test('steps through text, a scan and text in both directions', async ({page}) => {
  await page.goto('./');
  await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf');
  const current = page.locator('#reader .focused');
  const highlight = page.getByRole('button', {name:'Highlight'});
  await expect(current).toHaveText('Before scan');
  await page.keyboard.press('h');
  await page.keyboard.press('ArrowDown');
  await expect(current).toHaveAttribute('data-page', '2');
  await expect(current).toHaveAttribute('data-rendered', 'true');
  await expect(current).toBeInViewport();
  await expect(highlight).toBeDisabled();
  await page.keyboard.press('h');
  await expect(page.locator('mark')).toHaveText('Before scan');
  await page.keyboard.press('ArrowDown');
  await expect(current).toHaveText('After scan');
  await expect(highlight).toBeEnabled();
  await page.keyboard.press('h');
  await expect(page.locator('mark')).toHaveCount(2);
  await page.keyboard.press('ArrowUp');
  await expect(current).toHaveAttribute('data-page', '2');
  await expect(highlight).toBeDisabled();
  await page.keyboard.press('ArrowUp');
  await expect(current).toHaveText('Before scan');
  await expect(highlight).toBeEnabled();
});
