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

test('graph voice select omits neural models when on-device synthesis is unavailable', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        getVoices: () => [],
        speak() {},
        cancel() {},
        pause() {},
        resume() {},
      }),
    });
    Object.defineProperty(window, 'AudioContext', {configurable: true, value: undefined});
    Object.defineProperty(window, 'webkitAudioContext', {configurable: true, value: undefined});
  });
  await page.goto('./');
  await page.locator('#graph-mode-toggle').click();
  const voices = page.locator('#graph-voice');
  await expect(voices).toContainText('No local voice');
  await expect(voices).not.toContainText('Bryce');
  await expect(voices).not.toContainText('LJ Speech');
  await expect(voices).not.toContainText('Fahrettin');
  expect(await voices.locator('option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value)))
    .toEqual(['']);
});
