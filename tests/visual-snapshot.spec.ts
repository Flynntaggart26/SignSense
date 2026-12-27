import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('PDF handout screen snapshot (EN)', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveScreenshot('pdf-en.png', { fullPage: false });
});

test('Cards screen snapshot (EN)', async ({ page }) => {
  await page.goto('./');
  await page.locator('#workspace-cards').click();
  await page.waitForSelector('#cards:not([hidden])');
  await page.locator('#sample-deck').click();
  await expect(page).toHaveScreenshot('cards-en.png', { fullPage: false });
});

test('Lecture screen snapshot (EN)', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-tab=Lecture]').click();
  await page.waitForSelector('#lecture:not([hidden])');
  await expect(page.locator('video.lesson')).toHaveAttribute('poster', /cover\.svg/);
  await expect(page).toHaveScreenshot('lecture-en.png', { fullPage: false });
});

test('Graph screen snapshot (EN)', async ({ page }) => {
  await page.goto('./');
  await page.locator('.tab[data-tab="PDF"]').focus();
  await page.keyboard.press('m');
  await page.waitForFunction(() => (document.querySelector('#graph-value')?.textContent || '').length > 0, null, { timeout: 20000 });
  await expect(page).toHaveScreenshot('graph-en.png', { fullPage: false });
});

test('PDF handout screen snapshot (TR)', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Accessibility', exact: true }).click();
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(() => document.documentElement.lang === 'tr');
  await page.keyboard.press('Escape');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveScreenshot('pdf-tr.png', { fullPage: false });
});

test('High-contrast screen snapshot', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Access', exact: true }).click();
  await page.waitForSelector('dialog[open]');
  await page.locator('#study-contrast').check();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('high-contrast'));
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveScreenshot('hc-en.png', { fullPage: false });
});

test('Mobile 320px screen snapshot (EN)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveScreenshot('mobile-en.png', { fullPage: false });
});
