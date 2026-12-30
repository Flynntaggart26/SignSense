import {test} from '@playwright/test';

test('debug sidebar querySelector', async ({page}) => {
  await page.goto('./');
  await page.waitForTimeout(3000);
  
  // Check what root.querySelector('.sidebar') returns
  const result = await page.evaluate(() => {
    const root = document.querySelector('#app');
    if (!root) return 'no root';
    const sidebar = root.querySelector('.sidebar');
    return sidebar ? 'found' : 'null';
  });
  console.log('root.querySelector(.sidebar):', result);
  
  // Check if .sidebar exists anywhere
  const allSidebars = await page.evaluate(() => {
    return document.querySelectorAll('.sidebar').length;
  });
  console.log('document.querySelectorAll(.sidebar).length:', allSidebars);
  
  // Check the #app element
  const appEl = await page.evaluate(() => {
    const app = document.querySelector('#app');
    return app ? 'found' : 'not found';
  });
  console.log('#app element:', appEl);
  
  // Check innerHTML of #app
  const appHtml = await page.evaluate(() => {
    const app = document.querySelector('#app');
    return app ? app.innerHTML.substring(0, 500) : 'no app';
  });
  console.log('#app innerHTML start:', appHtml);
});