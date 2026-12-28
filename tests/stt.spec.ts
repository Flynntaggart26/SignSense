import {test, expect} from '@playwright/test';

test('video audio is transcribed on device with timestamped, seekable cues', async ({page, baseURL}) => {
  test.setTimeout(120_000);
  const origin = new URL(baseURL!).origin;
  const external: string[] = [];
  page.on('request', request => {
    const url = request.url();
    if (url.startsWith('blob:') || url.startsWith('data:')) return;
    if (new URL(url).origin !== origin) external.push(url);
  });

  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.locator('[data-tab=Lecture]').click();
  await page.locator('#video-file').setInputFiles('tests/lecture-speech.webm');
  await page.getByRole('button', {name: 'Transcript', exact: true}).click();
  await expect(page.locator('#transcript-status')).toHaveText('No captions available');

  const button = page.locator('#stt-generate');
  await expect(button).toBeVisible();
  await expect(button).toHaveText('Generate transcript');
  await button.click();
  await expect(button).toBeDisabled();
  await expect(page.locator('#transcript-status')).toContainText(/Reading the video audio|Loading the speech model|Transcribing/);

  const cues = page.locator('#transcript button');
  await expect(cues.first()).toBeVisible({timeout: 90_000});
  await expect(cues.first()).toContainText(/capital of Turkey/i);
  await expect(page.locator('#transcript')).toContainText(/middle of the country/i);
  await expect(page.locator('#transcript')).toContainText(/^0:0/);
  await expect(page.locator('#transcript-status')).toHaveText('Transcript created on this device.');
  await expect(button).toBeHidden();

  const second = cues.nth(1);
  await expect(second).toHaveAttribute('data-action', 'transcript-cue');
  await expect(second).toHaveAttribute('id', 'transcript-cue-2');
  await second.click();
  const video = page.locator('video.lesson');
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  await expect(second).toHaveAttribute('aria-current', 'true');
  await expect(video).toHaveJSProperty('paused', true);

  // The transcript is searchable with the existing transcript search UI.
  await page.locator('#find-query').fill('capital');
  await expect(page.locator('#find-count')).toHaveText('1 of 1');
  await page.locator('#find-seek').click();
  await expect(cues.first()).toHaveAttribute('aria-current', 'true');

  // Cues can be corrected without re-running speech recognition.
  const edit = page.locator('#transcript-edit');
  await expect(edit).toBeVisible();
  await expect(edit).toHaveText('Edit transcript');
  await edit.click();
  const dialog = page.locator('#transcript-editor');
  await expect(dialog).toBeVisible();
  const fields = dialog.locator('textarea');
  const cueCount = await cues.count();
  await expect(fields).toHaveCount(cueCount);
  await expect(fields.first()).toBeFocused();
  await fields.first().fill('Edited capital cue');
  await page.getByRole('button', {name: 'Save changes', exact: true}).click();
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();
  await expect(cues).toHaveCount(cueCount);
  await expect(cues.first()).toContainText('Edited capital cue');
  await expect(cues.first()).not.toContainText(/capital of Turkey/i);
  await expect(cues.first()).toHaveAttribute('aria-label', /Edited capital cue/);
  await expect(page.locator('#find-query')).toHaveValue('capital');
  await expect(page.locator('#find-count')).toHaveText('1 of 1');
  await page.locator('#find-query').fill('Edited capital');
  await expect(page.locator('#find-count')).toHaveText('1 of 1');
  await page.locator('#find-seek').click();
  await expect(cues.first()).toHaveAttribute('aria-current', 'true');
  await cues.nth(1).click();
  await expect(second).toHaveAttribute('aria-current', 'true');

  expect(external).toEqual([]);
});

test('transcription control follows the Turkish interface language', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#reader .text-lines .focused')).toHaveCount(1);
  await page.getByRole('button', {name: 'Accessibility', exact: true}).click();
  await page.waitForFunction(() => !document.querySelector('#a11y-panel')?.hidden);
  await page.locator('#a11y-ui-lang').selectOption('tr');
  await page.waitForFunction(() => document.documentElement.lang === 'tr');
  await page.locator('#a11y-title').focus();
  await page.keyboard.press('Escape');

  await page.locator('[data-tab=Lecture]').click();
  await page.locator('#video-file').setInputFiles('tests/lecture-speech.webm');
  const button = page.locator('#stt-generate');
  await expect(button).toBeVisible();
  await expect(button).toHaveText('Transkript oluştur');
  await expect(page.locator('#transcript-status')).toHaveText('Altyazı yok');
});
