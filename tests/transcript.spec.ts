import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();});
test('seek from transcript without autoplay and pause on workspace exit',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();await page.getByRole('button',{name:'Transcript',exact:true}).click();const cues=page.locator('#transcript button');await expect(cues).toHaveCount(4);await cues.nth(2).click();const video=page.locator('video.lesson');await expect(video).toHaveJSProperty('currentTime',16);await expect(video).toHaveJSProperty('paused',true);await page.locator('.actions #flip').click();await expect(video).toHaveJSProperty('paused',false);await page.locator('[data-tab=Cards]').click();await expect(video).toHaveJSProperty('paused',true);
});
