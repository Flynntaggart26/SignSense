import {test,expect} from '@playwright/test';

test('handout search folds Turkish characters, highlights matches and steps through them',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
  const input=page.locator('#find-handout');
  await input.fill('TURKIYE');
  const count=page.locator('#find-handout-count');
  await expect(count).toContainText('1 of ');
  await expect(page.locator('#reader [data-passage] mark.search-hit').first()).toBeVisible();
  const total=Number((await count.innerText()).split(' of ')[1]);
  expect(total).toBeGreaterThanOrEqual(1);
  if(total>1){
    await page.locator('#find-handout-next').click();
    await expect(count).toContainText(`2 of ${total}`);
    await page.locator('#find-handout-prev').click();
    await expect(count).toContainText(`1 of ${total}`);
  }
  await input.fill('no-such-handout-term');
  await expect(count).toHaveText('No matches');
  await expect(page.locator('#reader [data-passage] mark.search-hit')).toHaveCount(0);
  await input.fill('');
  await expect(count).toHaveText('');
});

test('saved passages and my cards can be searched and highlights survive',async({page})=>{
  await page.goto('./');
  await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
  await page.locator('#reader [data-passage]').filter({hasText:'Türkiye'}).first().click();
  await page.locator('#mark').click();
  await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
  await page.locator('#saved-passages').click();
  const savedFilter=page.locator('#saved-filter');
  await savedFilter.fill('TURKIYE');
  await expect(page.locator('#saved-filter-count')).toContainText('1 of 1 saved passages');
  await expect(page.locator('#saved-list li').first()).toBeVisible();
  await expect(page.locator('#saved-list mark.saved-hit').first()).toBeVisible();
  await savedFilter.fill('no-such-saved-term');
  await expect(page.locator('#saved-filter-count')).toHaveText('No matching saved passages');
  await expect(page.locator('#saved-list li').first()).toBeHidden();
  await savedFilter.fill('');
  await expect(page.locator('#saved-filter-count')).toHaveText('');
  await page.locator('#saved-list button[id^="make-card-"]').first().click();
  await expect(page.locator('#card-editor')).toHaveAttribute('open','');
  await page.locator('#save-card').click();
  await expect(page.locator('#app')).toHaveAttribute('data-tab','Cards');
  await expect(page.locator('#mine-deck')).toHaveAttribute('aria-pressed','true');
  const find=page.locator('#card-find');
  await find.fill('highlight');
  await expect(page.locator('#card-find-count')).toContainText('1 of 1 cards match');
  await expect(page.locator('#card-text mark.search-hit')).toHaveText('highlight');
  await find.fill('no-such-card-term');
  await expect(page.locator('#card-find-count')).toContainText('0 of 1 cards match');
  await expect(page.locator('#card-hint')).toContainText('No cards match your search.');
  await find.fill('');
  await expect(page.locator('#card-text')).not.toContainText('No cards match');
});
