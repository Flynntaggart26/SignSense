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
  const edit = page.getByRole('button', {name: 'Sayfa 1 metnini düzenle'});
  await expect(edit).toBeVisible();
  await expect(edit).toHaveText('Metni düzenle');
  await edit.click();
  const dialog = page.locator('#ocr-editor');
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Tanınan metni düzenle'})).toBeVisible();
  await expect(page.getByLabel('Sayfa metni')).toBeFocused();
  await expect(page.locator('#save-ocr-edit')).toHaveText('Değişiklikleri kaydet');
  await expect(page.locator('#cancel-ocr-edit')).toHaveText('İptal');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();
});

test('OCR text edits preserve passage ids, marks, search and cards', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.first()).toContainText(/HELLO/i, {timeout: 45_000});
  await expect(page.locator('#reader .text-lines')).toContainText(/Ankara/i);

  const firstId = await lines.first().getAttribute('data-passage');
  const ankara = lines.filter({hasText: /Ankara/i}).first();
  const ankaraId = await ankara.getAttribute('data-passage');
  const oldAnkara = (await ankara.textContent()) ?? '';
  await ankara.click();
  await page.keyboard.press('h');
  await expect(ankara.locator('mark')).toHaveCount(1);

  await page.getByRole('button', {name: 'Saved passages', exact: true}).click();
  const savedItem = page.locator('#saved-list li').filter({hasText: /Ankara/i});
  await savedItem.getByRole('button', {name: 'Make card', exact: true}).click();
  await page.getByRole('button', {name: 'Save card', exact: true}).click();
  await expect(page.locator('#cards')).toBeVisible();
  await page.locator('.tab[data-tab="PDF"]').click();

  const edit = page.getByRole('button', {name: 'Edit recognized text on page 1'});
  await edit.click();
  const dialog = page.locator('#ocr-editor');
  await expect(dialog).toBeVisible();
  const area = page.getByLabel('Page text');
  await expect(area).toBeFocused();
  const original = await area.inputValue();
  const originalIds = await lines.evaluateAll(els => els.map(el => el.getAttribute('data-passage')));
  const rows = original.split('\n');
  const index = rows.findIndex(line => /Ankara/i.test(line));
  expect(index).toBeGreaterThanOrEqual(0);
  rows[index] = 'Ankara is the corrected capital';
  rows.push('A newly added OCR line');

  await area.fill('  \n ');
  await page.getByRole('button', {name: 'Save changes', exact: true}).click();
  const error = page.locator('#ocr-editor-error');
  await expect(error).toHaveText('Enter at least one line of text.');
  await expect(error).toHaveAttribute('role', 'alert');
  await expect(area).toHaveAttribute('aria-invalid', 'true');
  await expect(area).toBeFocused();

  await area.fill(rows.join('\n'));
  await expect(error).toBeHidden();
  await page.getByRole('button', {name: 'Save changes', exact: true}).click();
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();

  const corrected = lines.filter({hasText: /Ankara is the corrected capital/}).first();
  await expect(corrected).toBeVisible();
  await expect(lines.filter({hasText: /A newly added OCR line/}).first()).toBeVisible();
  await expect(corrected).toHaveAttribute('data-passage', ankaraId!);
  await expect(lines.first()).toHaveAttribute('data-passage', firstId!);
  await expect(corrected.locator('mark')).toHaveText('Ankara is the corrected capital');
  const ids = await lines.evaluateAll(els => els.map(el => el.getAttribute('data-passage')));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(originalIds.length + 1);
  for (const id of originalIds) expect(ids).toContain(id);

  await page.locator('#find-handout').fill('corrected capital');
  await expect(page.locator('#find-handout-count')).toHaveText('1 of 1');
  await expect(corrected.locator('mark.search-hit')).toContainText(/corrected/i);
  await page.locator('#find-handout').fill('');
  await expect(corrected.locator('mark')).toHaveCount(1);

  await page.getByRole('button', {name: 'Reading view', exact: true}).click();
  await expect(page.locator('#reader')).toContainText('Ankara is the corrected capital');
  await page.getByRole('button', {name: 'Original view', exact: true}).click();

  await page.getByRole('button', {name: 'Saved passages', exact: true}).click();
  await expect(page.locator('#saved-list')).toContainText('Ankara is the corrected capital');
  expect(oldAnkara).toContain('Ankara');
  await expect(page.locator('#saved-list')).not.toContainText(oldAnkara);
  await page.getByRole('button', {name: 'Close saved passages', exact: true}).click();

  await page.locator('.tab[data-tab="Cards"]').click();
  await page.locator('#mine-deck').click();
  await page.locator('.actions #flip').click();
  await expect(page.locator('#card-text')).toContainText('Ankara is the corrected capital');
});

test('OCR editor cancels with Escape and keeps the recognized text', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.first()).toContainText(/HELLO/i, {timeout: 45_000});
  const before = await lines.allTextContents();
  const edit = page.getByRole('button', {name: 'Edit recognized text on page 1'});
  await edit.click();
  const area = page.getByLabel('Page text');
  await expect(area).toBeFocused();
  await area.fill('Discarded edit');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ocr-editor')).toBeHidden();
  await expect(edit).toBeFocused();
  expect(await lines.allTextContents()).toEqual(before);
});
