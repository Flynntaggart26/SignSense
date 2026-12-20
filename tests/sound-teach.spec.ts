import { expect, test } from '@playwright/test';
import { installTeaching } from './fixtures/teach-stream';

test('fourth attempt cannot train itself', async ({ page }) => {
  await installTeaching(page, ['background', 'ok', 'ok', 'ok', 'miss']);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sound alerts', exact: true }).click();
  await page.getByRole('button', { name: 'Teach a sound', exact: true }).click();
  await page.getByRole('button', { name: 'Sample background', exact: true }).click();
  await expect(page.locator('#teach-status')).toContainText('Background captured');
  for (const name of ['Capture example 1', 'Capture example 2', 'Capture example 3']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('#teach-status')).toContainText(/Example [123] of 3 captured/);
  }
  await page.getByRole('button', { name: 'Test sound', exact: true }).click();
  await expect(page.locator('#teach-status')).toContainText('Try again');
  await expect(page.locator('#use-profile')).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel training' }).click();
  await expect(page.locator('#sound-state')).toHaveText('Stopped');
});
