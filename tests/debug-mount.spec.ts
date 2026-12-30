import {test} from '@playwright/test';

test('debug mountA11yUi', async ({page}) => {
  await page.goto('./');
  await page.waitForTimeout(3000);
  
  // Check if sidebar exists in root
  const sidebarInRoot = await page.evaluate(() => {
    const root = document.querySelector('#app');
    if (!root) return 'no root';
    const sidebar = root.querySelector('.sidebar');
    return sidebar ? 'found' : 'not found';
  });
  console.log('sidebar in root:', sidebarInRoot);
  
  // Check if mountA11yUi function exists
  const hasMountA11yUi = await page.evaluate(() => {
    return typeof (window as any).mountA11yUi === 'function';
  });
  console.log('mountA11yUi exposed:', hasMountA11yUi);
  
  // Try calling mountA11yUi manually
  const result = await page.evaluate(() => {
    const root = document.querySelector('#app');
    if (!root) return 'no root';
    const sidebar = root.querySelector('.sidebar');
    if (!sidebar) return 'no sidebar';
    
    // Create the button manually
    const btn = document.createElement('button');
    btn.className = 'access-open';
    btn.textContent = 'Accessibility';
    sidebar.append(btn);
    return 'appended';
  });
  console.log('manual append:', result);
  
  // Check if button now exists
  const accessOpenCount = await page.locator('.access-open').count();
  console.log('access-open count after manual:', accessOpenCount);
});