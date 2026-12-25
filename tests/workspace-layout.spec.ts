import {test,expect} from '@playwright/test';

for (const width of [320, 768, 1232]) {
  test('Lecture controls and empty deck navigation at '+width, async({page})=>{
    await page.setViewportSize({width,height:901});
    await page.goto('./');
    await page.locator('#workspace-cards').click();
    await page.locator('#mine-deck').click();
    await expect(page.locator('#flip')).toBeDisabled();
    await page.locator('#workspace-lecture').click();
    await expect(page.locator('#flip')).toBeEnabled();
    await expect(page.locator('.material-card')).toBeHidden();
    await expect(page.locator('.lecture-files')).toBeVisible();
    await page.locator('#transcript-toggle').click();
    await expect(page.locator('#transcript-toggle')).toHaveAttribute('aria-expanded','true');
    await expect(page.locator('#transcript button')).toHaveCount(4);
    await page.locator('video.lesson').evaluate((v:HTMLVideoElement)=>v.currentTime=18);
    await expect(page.locator('#transcript-cue-3')).toHaveAttribute('aria-current','true');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator('#workspace-cards').click();
    await expect(page.locator('#flip')).toBeDisabled();
    await page.locator('#workspace-pdf').click();
    await expect(page.locator('#next')).toBeEnabled();
    await expect(page.locator('.lecture-files')).toBeHidden();
  });
}
