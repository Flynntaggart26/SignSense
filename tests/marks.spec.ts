import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible();});
test('a late PDF cannot replace newer pasted text',async({page})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('**/slow.pdf',async route=>{await gate;await route.fulfill({body:readFileSync('tests/scan.pdf'),contentType:'application/pdf'});});
 await page.evaluate(()=>{const original=URL.createObjectURL;URL.createObjectURL=(blob)=>blob instanceof File&&blob.name==='slow.pdf'?location.origin+'/slow.pdf':original(blob);});
 await page.locator('#pdf-file').setInputFiles({name:'slow.pdf',mimeType:'application/pdf',buffer:readFileSync('tests/scan.pdf')});
 await page.getByRole('button',{name:'Paste text',exact:true}).click();await page.getByLabel('Passage text').fill('Newest text');await page.getByRole('button',{name:'Use text',exact:true}).click();
 release();await page.waitForResponse('**/slow.pdf');
 await expect(page.locator('#reader [aria-current=true]')).toHaveText('Newest text');
});
test('bad replacement preserves marks',async({page})=>{
 await page.locator('#mark').click();
 await page.locator('#pdf-file').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});
 await page.getByRole('button',{name:'Replace document',exact:true}).click();
 await expect(page.getByText('Could not open document',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Saved passages',exact:true}).click();
 await expect(page.locator('#saved-list li')).toHaveCount(1);
 await page.getByRole('button',{name:'Undo highlight change',exact:true}).click();
 await expect(page.locator('#saved-list li')).toHaveCount(0);
});
test('same failed PDF can be selected again',async({page})=>{
 const file={name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')};
 const input=page.locator('#pdf-file');
 await page.locator('#mark').click();
 await input.setInputFiles(file);
 await page.getByRole('button',{name:'Replace document',exact:true}).click();
 await expect(page.getByText('Could not open document',{exact:true})).toBeVisible();
 await input.setInputFiles(file);
 await page.getByRole('button',{name:'Replace document',exact:true}).click();
 await expect(page.getByText('Could not open document',{exact:true})).toBeVisible();
});
test('successful replacement clears marks and undo history',async({page})=>{
 await page.locator('#mark').click();
 await page.locator('#pdf-file').setInputFiles('tests/scan.pdf');
 await page.getByRole('button',{name:'Replace document',exact:true}).click();
 await expect(page.getByText('Image-only page',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Saved passages',exact:true}).click();
 await page.getByRole('button',{name:'Undo highlight change',exact:true}).click();
 await expect(page.locator('#saved-list li')).toHaveCount(0);
 await expect(page.locator('#mark')).toBeDisabled();
});
test('paste stays literal and cancel preserves the document',async({page})=>{
 const original=await page.locator('#reader [aria-current=true]').textContent();
 await page.getByRole('button',{name:'Paste text',exact:true}).click();
 await page.getByLabel('Passage text').fill('<b>test</b>');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.locator('#reader [aria-current=true]')).toHaveText(original!);
 await page.getByRole('button',{name:'Paste text',exact:true}).click();
 await page.getByLabel('Passage text').fill('<b>test</b>\n\nSecond paragraph');
 await page.getByRole('button',{name:'Use text',exact:true}).click();
 await expect(page.locator('#reader [aria-current=true]')).toHaveText('<b>test</b>');
 await expect(page.locator('#reader b')).toHaveCount(0);
});
test('saved passages return, remove, undo and replacement cancel',async({page})=>{
 await page.locator('#mark').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Saved passages',exact:true}).click();
 await page.getByRole('button',{name:'Remove',exact:true}).click();
 await expect(page.locator('#saved-heading')).toBeFocused();
 await page.getByRole('button',{name:'Undo highlight change',exact:true}).click();
 await expect(page.locator('#saved-list li')).toHaveCount(1);
 await page.getByRole('button',{name:'Return to passage',exact:true}).click();
 await expect(page.locator('#reader [aria-current=true]')).toBeFocused();
 await page.locator('#pdf-file').setInputFiles('tests/scan.pdf');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.locator('#reader mark')).toHaveCount(1);
});
