import {test} from '@playwright/test';

test('debug DOM', async ({page}) => {
  await page.goto('./');
  await page.waitForTimeout(3000);
  const html = await page.content();
  const hasSidebar = html.includes('class="sidebar"');
  const hasAccessOpen = html.includes('class="access-open"');
  const hasAppShell = html.includes('class="app-shell"');
  console.log('hasSidebar:', hasSidebar);
  console.log('hasAccessOpen:', hasAccessOpen);
  console.log('hasAppShell:', hasAppShell);
  const sidebars = await page.locator('.sidebar').count();
  console.log('sidebar count:', sidebars);
  const accessOpens = await page.locator('.access-open').count();
  console.log('access-open count:', accessOpens);
  const classes = await page.evaluate(() => {
    const els = document.querySelectorAll('[class]');
    return Array.from(els).map(el => el.className).filter(c => c.includes('sidebar') || c.includes('access'));
  });
  console.log('classes:', classes);
});