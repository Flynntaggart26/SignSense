import {test} from '@playwright/test';

test('debug error stack', async ({page}) => {
  const errors: {message: string, stack?: string}[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push({message: msg.text(), stack: ''});
    }
  });
  page.on('pageerror', err => {
    errors.push({message: err.message, stack: err.stack});
  });
  
  await page.goto('./');
  await page.waitForTimeout(5000);
  
  for (const err of errors) {
    console.log('ERROR:', err.message);
    if (err.stack) console.log('STACK:', err.stack);
  }
});