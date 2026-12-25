import { test, expect } from '@playwright/test';

test('returning to the graph cannot play an invalid or superseded equation', async ({page}) => {
  await page.goto('./');
  const toggle = page.locator('#graph-mode-toggle');
  const play = page.locator('#graph-play');
  const expression = page.locator('#graph-f');
  await toggle.click();
  await expect(play).toBeEnabled({timeout: 18000});
  await expression.fill('1+');
  await expect(page.locator('#graph-error')).toBeVisible({timeout: 18000});
  await toggle.click();
  await toggle.click();
  await expect(play).toBeDisabled();
  await page.locator('#graph-x').press('ArrowRight');
  await expect(play).toBeDisabled();
  // Leave synchronously before the editor's debounce expires.
  await expression.evaluate((el: HTMLInputElement) => {
    el.value = 'x+6';
    el.dispatchEvent(new Event('input', {bubbles:true}));
    document.querySelector<HTMLButtonElement>('#graph-mode-toggle')!.click();
  });
  await expect(expression).toBeHidden();
  await toggle.click();
  await expect(page.locator('#graph-expression')).toContainText('x+6', {timeout:18000});
  await expect(page.locator('#graph-error')).toBeHidden();
  await expect(play).toBeEnabled();
});

test('no local voice leaves a clear unavailable preview', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, 'getVoices', {value: () => []});
  });
  await page.goto('./');
  await page.locator('#graph-mode-toggle').click();
  await expect(page.locator('#graph-voice')).toContainText('No local voice');
  await expect(page.locator('#graph-voice-preview')).toBeDisabled();
});

test('late CSV result cannot replace a newer expression or reopen a closed graph', async ({page}) => {
  await page.addInitScript(() => {
    File.prototype.text = () => new Promise<string>(resolve => {
      window.addEventListener('release-csv', () => resolve('x,y\n0,1\n1,2'), {once:true});
    });
  });
  await page.goto('./');
  const toggle = page.locator('#graph-mode-toggle');
  await toggle.click();
  const equation = page.locator('#graph-expression');
  await expect(equation).toContainText('f(x)', {timeout:18000});
  const upload = () => page.locator('#graph-csv').setInputFiles({name:'slow.csv', mimeType:'text/csv', buffer:Buffer.from('x,y\n0,1\n1,2')});
  const release = () => page.evaluate(() => window.dispatchEvent(new Event('release-csv')));
  await upload();
  await page.locator('#graph-f').fill('x+1');
  await page.locator('#graph-f').press('Enter');
  await expect(equation).toContainText('x+1', {timeout:18000});
  await release();
  await expect(page.locator('#graph-loading')).toBeEmpty();
  await upload();
  await toggle.click();
  await release();
  await expect(page.locator('#graph-loading')).toBeEmpty();
  await toggle.click();
  await expect(equation).toContainText('x+1');
  await expect(page.locator('#graph-csv')).toHaveValue('');
  await upload();
  await release();
  await expect(equation).toContainText('CSV data', {timeout:18000});
});
