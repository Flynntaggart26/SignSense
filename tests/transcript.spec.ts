import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();});
test('seek from transcript without autoplay and pause on workspace exit',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();await page.getByRole('button',{name:'Transcript',exact:true}).click();const cues=page.locator('#transcript button');await expect(cues).toHaveCount(4);await cues.nth(2).click();const video=page.locator('video.lesson');await expect(video).toHaveJSProperty('currentTime',16);await expect(video).toHaveJSProperty('paused',true);await page.locator('.actions #flip').click();await expect(video).toHaveJSProperty('paused',false);await page.locator('[data-tab=Cards]').click();await expect(video).toHaveJSProperty('paused',true);
});
test('local video reports missing captions and accepts a local VTT',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();await page.locator('#video-file').setInputFiles('public/demo/lesson.mp4');await page.getByRole('button',{name:'Transcript',exact:true}).click();await expect(page.locator('#transcript-status')).toHaveText('No captions available');
 await page.locator('#caption-file').setInputFiles('public/demo/lesson.vtt');await expect(page.locator('#transcript button')).toHaveCount(4);await page.locator('#caption-file').setInputFiles({name:'invalid.vtt',mimeType:'text/vtt',buffer:Buffer.from('invalid')});await expect(page.locator('#transcript-status')).toHaveText('No captions available');await expect(page.locator('#transcript button')).toHaveCount(0);
});
