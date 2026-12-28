import {test, expect} from '@playwright/test';

test('OCR on a scanned PDF makes the page readable and highlightable', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await expect(page.getByText('Image-only page')).toBeVisible();
  const button = page.getByRole('button', {name: 'Recognize text on this page'});
  await expect(button).toBeVisible();
  await expect(button).toHaveText('Recognize text');
  await button.click();
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.first()).toContainText(/HELLO/i, {timeout: 45_000});
  await expect(page.locator('#reader .text-lines')).toContainText(/Ankara/i);
  await expect(page.getByText('Image-only page')).toHaveCount(0);
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await expect(page.getByRole('button', {name: 'Highlight passage', exact: true})).toBeEnabled();
  await page.keyboard.press('h');
  await expect(page.locator('mark')).toHaveCount(1);
  await expect(page.getByText(/Page 1 is now readable/)).toBeVisible();
});

test('OCR controls follow the Turkish interface language', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(() => !document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(() => document.documentElement.lang === 'tr');
  await page.locator('#a11y-title').focus();
  await page.keyboard.press('Escape');
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  const button = page.getByRole('button', {name: 'Bu sayfadaki metni tanı'});
  await expect(button).toBeVisible();
  await expect(button).toHaveText('Metni tanı');
  await button.click();
  await expect(page.locator('#reader .text-lines p').first()).toBeVisible({timeout: 45_000});
  await expect(page.getByText('1. sayfa artık okunabilir ve işaretlenebilir.')).toBeVisible();
});
