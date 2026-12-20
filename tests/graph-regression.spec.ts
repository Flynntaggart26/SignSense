import {test,expect} from '@playwright/test';

test('same lesson, no autoplay after return',async({page})=>{
 await page.goto('./');
 await page.locator('[data-tab=Lecture]').click();
 const video=page.locator('video.lesson');
 await video.evaluate(async v=>{const media=v as HTMLVideoElement;media.muted=true;await media.play()});
 await page.keyboard.press('m');
 await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
 await expect(video).toHaveJSProperty('paused',true);
 const time=await video.evaluate(v=>(v as HTMLVideoElement).currentTime);
 await page.keyboard.press('m');
 await expect(video).toHaveJSProperty('paused',true);
 expect(await video.evaluate(v=>(v as HTMLVideoElement).currentTime)).toBeCloseTo(time,1);
});

test('repeat mode transitions preserve reading position and selected card',async({page})=>{
 await page.goto('./');
 const reader=page.locator('#reader [aria-current=true]');
 const passage=await reader.getAttribute('data-passage');
 for(let i=0;i<20;i++){
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
  await page.keyboard.press('m');
  await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
  await expect(reader).toHaveAttribute('data-passage',passage!);
 }
 await page.locator('[data-tab=Cards]').click();
 const active=page.locator('.card-face[aria-current=true], [data-card].selected').first();
 const before=await active.count()?await active.getAttribute('data-card'):null;
 await page.keyboard.press('m');await expect(page.locator('#app')).toHaveAttribute('data-mode','GRAPH_MODE');
 await page.keyboard.press('m');await expect(page.locator('#app')).toHaveAttribute('data-mode','READING_MODE');
 if(before!==null)await expect(active).toHaveAttribute('data-card',before);
});
