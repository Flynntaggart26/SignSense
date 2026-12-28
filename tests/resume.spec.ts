import {test,expect} from '@playwright/test';

test('resume toggle follows the Turkish interface language', async ({page}) => {
  test.setTimeout(60_000);
  await page.goto('./');
  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(()=>document.documentElement.lang==='tr');
  await page.locator('#a11y-title').focus();
  await page.keyboard.press('Escape');

  await page.getByRole('button', {name: 'Erişilebilirlik', exact: true}).click();
  const resume = page.locator('#a11y-resume-pos');
  await expect(resume).toBeVisible();
  await expect(page.locator('#a11y-resume-pos-label')).toContainText('Kaldığım yerden devam et');
  await page.keyboard.press('Escape');
});

test('resume dialog appears when reopening the same PDF with resume enabled', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('./');

  // Enable resume in Accessibility panel
  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-resume-pos').check();
  await page.keyboard.press('Escape');

  // Open and OCR a scanned PDF
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  await page.locator('#reader .text-lines p').first().waitFor({timeout: 45_000});

  // Navigate to the second passage (triggers passagechange + debounced save)
  await page.locator('#reader .text-lines p').nth(1).click();
  await page.waitForTimeout(2500);

  // Reopen the same PDF → page renders but no passages yet
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');

  // Run OCR again → passages created → pendingResume triggers dialog
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  const dlg = page.locator('#resume-dialog');
  await expect(dlg).toBeVisible({timeout: 60_000});
  await expect(page.getByRole('heading', {name: 'Resume reading'})).toBeVisible();
  await expect(page.locator('#resume-desc')).toContainText(/Return to page/);

  // 'Start from beginning' closes dialog and goes to first passage
  await page.getByRole('button', {name: 'Start from beginning', exact: true}).click();
  await expect(dlg).toBeHidden();
  await page.waitForTimeout(500);
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.first()).toHaveAttribute('aria-current', 'true');
});

test('resume button navigates to the saved passage', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('./');

  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-resume-pos').check();
  await page.keyboard.press('Escape');

  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  await page.locator('#reader .text-lines p').first().waitFor({timeout: 45_000});

  await page.locator('#reader .text-lines p').nth(1).click();
  await page.waitForTimeout(2500);

  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();

  const dlg = page.locator('#resume-dialog');
  await expect(dlg).toBeVisible({timeout: 60_000});

  await page.getByRole('button', {name: 'Resume', exact: true}).click();
  await expect(dlg).toBeHidden();
  await page.waitForTimeout(500);
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(lines.first()).not.toHaveAttribute('aria-current', 'true');
});

test('forget position clears the saved state and no dialog appears', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('./');

  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-resume-pos').check();
  await page.keyboard.press('Escape');

  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  await page.locator('#reader .text-lines p').first().waitFor({timeout: 45_000});

  await page.locator('#reader .text-lines p').nth(1).click();
  await page.waitForTimeout(2500);

  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();

  const dlg = page.locator('#resume-dialog');
  await expect(dlg).toBeVisible({timeout: 60_000});

  await page.getByRole('button', {name: 'Forget position', exact: true}).click();
  await expect(dlg).toBeHidden();
  await page.waitForTimeout(500);
  const lines = page.locator('#reader .text-lines p');
  await expect(lines.first()).toHaveAttribute('aria-current', 'true');

  // Reopen again → no dialog because position was forgotten
  await page.locator('#pdf-file').setInputFiles('tests/scan-text.pdf');
  await page.getByRole('button', {name: 'Recognize text on this page'}).click();
  await expect(dlg).toBeHidden({timeout: 30_000});
});
