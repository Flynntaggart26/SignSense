import { expect, test } from '@playwright/test';
import { installTeaching } from './fixtures/teach-stream';

test('fourth attempt cannot train itself', async ({ page }) => {
  await installTeaching(page, ['background', 'ok', 'ok', 'ok', 'miss']);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sound alerts', exact: true }).click();
  await page.getByRole('button', { name: 'Teach a sound', exact: true }).click();
  for (const name of ['Sample background', 'Capture example 1', 'Capture example 2', 'Capture example 3', 'Test sound'])
    await page.getByRole('button', { name, exact: true }).click();
  await expect(page.locator('#teach-status')).toContainText('Try again');
  await expect(page.locator('#use-profile')).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel training' }).click();
  await expect(page.locator('#sound-state')).toHaveText('Stopped');
});
