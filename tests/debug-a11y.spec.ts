import {test} from '@playwright/test';

test('debug a11y', async ({page}) => {
  await page.goto('./');
  await page.waitForTimeout(5000);
  // Check if mountA11yUi ran by looking for a11y-panel
  const a11yPanel = await page.locator('#a11y-panel').count();
  console.log('a11y-panel count:', a11yPanel);
  // Check for access-open button
  const accessOpen = await page.locator('.access-open').count();
  console.log('access-open count:', accessOpen);
  // Check if sidebar has the button as child
  const sidebarHtml = await page.locator('.sidebar').innerHTML();
  console.log('sidebar HTML length:', sidebarHtml.length);
  console.log('sidebar HTML:', sidebarHtml.substring(0, 2000));
});