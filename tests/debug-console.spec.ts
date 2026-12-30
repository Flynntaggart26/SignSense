import {test} from '@playwright/test';

test('debug console errors', async ({page}) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));
  
  await page.goto('./');
  await page.waitForTimeout(5000);
  
  console.log('Console errors:', errors);
  
  // Check if study.ts mounted
  const hasStudy = await page.evaluate(() => {
    return typeof (window as any).studyMounted !== 'undefined';
  });
  console.log('study mounted flag:', hasStudy);
  
  // Check for any a11y related elements
  const a11yElements = await page.evaluate(() => {
    return document.querySelectorAll('[id*="a11y"], [class*="a11y"]').length;
  });
  console.log('a11y elements count:', a11yElements);
});