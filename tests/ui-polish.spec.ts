import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('first load shows a loading skeleton and clears it after the handout renders', async({page}) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/demo/notes.pdf', async route => {
    await gate;
    await route.continue();
  });
  await page.goto('./', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#reader .pdf-loading-bar')).toBeVisible();
  await expect(page.locator('#reader .pdf-skeleton')).toBeVisible();
  await expect(page.locator('.pdf-skeleton-label')).toHaveText('Opening document…');
  await expect(page.locator('.pdf-skeleton-page')).toHaveCount(2);
  release();
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#reader .pdf-skeleton')).toHaveCount(0);
  await expect(page.locator('#reader .pdf-loading-bar')).toHaveCount(0);
});

test('replacing a document keeps the current page visible and shows the progress bar', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/slow.pdf', async route => {
    await gate;
    await route.fulfill({body: readFileSync('tests/scan.pdf'), contentType: 'application/pdf'});
  });
  await page.evaluate(() => {
    const original = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => blob instanceof File && blob.name === 'slow.pdf'
      ? location.origin + '/slow.pdf'
      : original(blob);
  });
  await page.locator('#pdf-file').setInputFiles({
    name: 'slow.pdf',
    mimeType: 'application/pdf',
    buffer: readFileSync('tests/scan.pdf'),
  });
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#reader .pdf-loading-bar')).toBeVisible();
  await expect(page.locator('#reader .pdf-skeleton')).toHaveCount(0);
  await expect(page.locator('#reader canvas.pdf-page').first()).toBeVisible();
  release();
  await expect(page.getByText('Image-only page', {exact: true})).toBeVisible({timeout: 20000});
  await expect(page.locator('#reader')).toHaveAttribute('aria-busy', 'false');
});

test('replacement errors appear once as a dismissible status toast', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout: 20000});
  await page.locator('#pdf-file').setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('bad'),
  });
  const toast = page.locator('.toast');
  await expect(toast).toHaveCount(1);
  const message = toast.locator('.toast-message');
  await expect(message).toHaveAttribute('role', 'status');
  await expect(message).toHaveText('Could not open document');
  await expect(page.getByText('Could not open document', {exact: true})).toHaveCount(1);
  await toast.getByRole('button', {name: 'Dismiss notification'}).click();
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('empty deck and unmatched card search use the empty-state treatment', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#workspace-cards').click();
  await page.locator('#mine-deck').click();
  await expect(page.locator('#cards')).toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#card-text')).toContainText('No cards yet');
  await expect(page.locator('#card-hint')).toContainText('stays on this device');
  await expect(page.locator('#card-find-count')).toHaveAttribute('data-empty', 'false');
  await page.locator('#card-find').fill('zzzz');
  await expect(page.locator('#card-find-count')).toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#card-find-count')).toContainText('0 of 0 cards match');
  await page.locator('#sample-deck').click();
  await expect(page.locator('#cards')).toHaveAttribute('data-empty', 'false');
});

test('saved passages panel and Access dialog explain empty and shortcut states', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#saved-passages').click();
  await expect(page.locator('#saved-empty')).toBeVisible();
  await expect(page.locator('#saved-empty')).toContainText('No saved passages yet');
  await page.locator('#close-saved').click();
  await page.locator('#reader [data-passage]').first().click();
  await page.locator('#mark').click();
  await page.locator('#saved-passages').click();
  await expect(page.locator('#saved-empty')).toBeHidden();
  await page.locator('#close-saved').click();
  await page.getByRole('button', {name: 'Access', exact: true}).click();
  const shortcuts = page.locator('.access-shortcuts');
  await expect(shortcuts).toBeVisible();
  await shortcuts.locator('summary').click();
  await expect(shortcuts).toContainText('Keyboard shortcuts');
  await expect(shortcuts).toContainText('Navigate');
  await expect(shortcuts).toContainText('Flip or play/pause');
});

test('card moves animate only when motion is allowed', async({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout: 20000});
  await page.locator('#workspace-cards').click();
  await page.locator('#sample-deck').click();
  await page.locator('#flip').click();
  await expect(page.locator('.flashcard')).toHaveClass(/is-flipping/);
  await page.locator('#next').click();
  await expect(page.locator('.flashcard')).toHaveClass(/is-flipping/);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.locator('#next').click();
  await expect(page.locator('.flashcard')).not.toHaveClass(/is-flipping/);
});
