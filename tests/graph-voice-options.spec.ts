import { test, expect } from '@playwright/test';

test('graph voice select lists the neural voice models', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, 'getVoices', {value: () => []});
  });
  await page.goto('./');
  await page.locator('#graph-mode-toggle').click();
  const voices = page.locator('#graph-voice');
  await expect(voices).toContainText('Bryce');
  await expect(voices).toContainText('LJ Speech');
  await expect(voices).toContainText('No local voice');
});
