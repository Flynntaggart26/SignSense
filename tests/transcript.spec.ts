import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();});
test('seek from transcript without autoplay and pause on workspace exit',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();await page.getByRole('button',{name:'Transcript',exact:true}).click();const cues=page.locator('#transcript button');await expect(cues).toHaveCount(4);await cues.nth(2).click();const video=page.locator('video.lesson');await expect(video).toHaveJSProperty('currentTime',16);await expect(video).toHaveJSProperty('paused',true);await page.locator('.actions #flip').click();await expect(video).toHaveJSProperty('paused',false);await page.locator('[data-tab=Cards]').click();await expect(video).toHaveJSProperty('paused',true);
});
test('local video reports missing captions and accepts a local VTT',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();await page.locator('#video-file').setInputFiles('public/demo/lesson.mp4');await page.getByRole('button',{name:'Transcript',exact:true}).click();await expect(page.locator('#transcript-status')).toHaveText('No captions available');
 await page.locator('#caption-file').setInputFiles('public/demo/lesson.vtt');await expect(page.locator('#transcript button')).toHaveCount(4);await page.locator('#caption-file').setInputFiles({name:'invalid.vtt',mimeType:'text/vtt',buffer:Buffer.from('invalid')});await expect(page.locator('#transcript-status')).toHaveText('No captions available');await expect(page.locator('#transcript button')).toHaveCount(0);
});

test('VTT transcript cues can be corrected, validated, cancelled and searched',async({page})=>{
 await page.locator('[data-tab=Lecture]').click();
 const edit=page.getByRole('button',{name:'Edit transcript',exact:true});
 await expect(edit).toBeHidden();
 await page.getByRole('button',{name:'Transcript',exact:true}).click();
 const cues=page.locator('#transcript button');
 await expect(cues).toHaveCount(4);
 await expect(edit).toBeVisible();
 await edit.click();
 const dialog=page.locator('#transcript-editor');
 await expect(dialog).toBeVisible();
 await expect(page.getByRole('heading',{name:'Edit transcript'})).toBeVisible();
 const fields=dialog.locator('textarea');
 await expect(fields).toHaveCount(4);
 await expect(fields.first()).toBeFocused();

 await fields.nth(1).fill('Cancelled text');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(dialog).toBeHidden();
 await expect(edit).toBeFocused();
 await expect(cues.nth(1)).not.toContainText('Cancelled text');

 await edit.click();
 await fields.first().fill('   ');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 const error=dialog.locator('#transcript-editor-error');
 await expect(error).toHaveText('Enter text for every cue.');
 await expect(error).toHaveAttribute('role','alert');
 await expect(fields.first()).toHaveAttribute('aria-invalid','true');
 await expect(fields.first()).toBeFocused();

 await fields.first().fill('  Edited   first cue  ');
 await fields.nth(1).fill('Second cue corrected');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(dialog).toBeHidden();
 await expect(edit).toBeFocused();
 await expect(cues).toHaveCount(4);
 await expect(cues.first()).toContainText('Edited first cue');
 await expect(cues.first()).not.toContainText(/Türkiye sits/);
 await expect(cues.nth(1)).toContainText('Second cue corrected');
 await expect(cues.first()).toHaveAttribute('aria-label',/Edited first cue/);
 await expect(cues.first()).toHaveAttribute('data-action','transcript-cue');
 await expect(cues.first()).toHaveAttribute('id','transcript-cue-1');

 await page.getByLabel('Find in transcript').fill('corrected');
 await expect(page.locator('#find-count')).toHaveText('1 of 1');
 await page.locator('#find-seek').click();
 const video=page.locator('video.lesson');
 await expect(video).toHaveJSProperty('currentTime',8);
 await expect(cues.nth(1)).toHaveAttribute('aria-current','true');
 await cues.first().click();
 await expect(video).toHaveJSProperty('currentTime',0);
 await expect(cues.first()).toHaveAttribute('aria-current','true');
 await expect(video).toHaveJSProperty('paused',true);

 await page.locator('#transcript-toggle').click();
 await expect(edit).toBeHidden();
 await page.locator('#transcript-toggle').click();
 await expect(edit).toBeVisible();
});

test('transcript editor labels follow the Turkish interface language',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:'Accessibility',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
 await page.locator('#a11y-ui-lang').selectOption('tr');
 await page.waitForFunction(()=>document.documentElement.lang==='tr');
 await page.locator('#a11y-title').focus();
 await page.keyboard.press('Escape');
 await page.locator('[data-tab=Lecture]').click();
 await page.getByRole('button',{name:'Transkript',exact:true}).click();
 const edit=page.getByRole('button',{name:'Transkripti düzenle',exact:true});
 await expect(edit).toBeVisible();
 await edit.click();
 const dialog=page.locator('#transcript-editor');
 await expect(dialog).toBeVisible();
 await expect(page.locator('#transcript-editor-title')).toHaveText('Transkripti düzenle');
 await expect(page.locator('#transcript-editor-hint')).toContainText('Başlangıç zamanları değişmez');
 await expect(page.locator('#save-transcript-edit')).toHaveText('Değişiklikleri kaydet');
 await expect(page.locator('#cancel-transcript-edit')).toHaveText('İptal');
 await expect(dialog.locator('.transcript-editor-label').first()).toContainText('İpucu 1');
 await page.keyboard.press('Escape');
 await expect(dialog).toBeHidden();
 await expect(edit).toBeFocused();
});
