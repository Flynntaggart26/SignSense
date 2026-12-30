import {test} from '@playwright/test';

test('debug all console', async ({page}) => {
  const logs: {type: string, text: string}[] = [];
  page.on('console', msg => logs.push({type: msg.type(), text: msg.text()}));
  page.on('pageerror', err => logs.push({type: 'pageerror', text: err.message, stack: err.stack}));
  
  await page.goto('./');
  await page.waitForTimeout(5000);
  
  for (const log of logs) {
    console.log(`[${log.type}] ${log.text}`);
    if (log.stack) console.log('STACK:', log.stack);
  }
});