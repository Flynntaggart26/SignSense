import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

const snapshotFile=(overrides:Record<string,unknown>={})=>JSON.stringify({
 version:1,
 exportedAt:'2026-12-26T10:00:00.000Z',
 marks:[],
 cards:[],
 reading:{tab:'PDF',passageId:null,page:1},
 graph:null,
 preferences:{uiLang:'en',autoRead:false,voice:null},
 ...overrides,
},null,2);

test('exports the session locally and imports it back after changes',async({page})=>{
 await page.goto('./');
 await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
 await page.locator('#reader [data-passage]').first().click();
 await page.locator('#mark').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#snapshot-export').click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/^signsense-session-\d{4}-\d{2}-\d{2}\.json$/);
 const raw=await readFile(await download.path(),'utf8');
 const snapshot=JSON.parse(raw);
 expect(snapshot.version).toBe(1);
 expect(snapshot.marks).toHaveLength(1);
 expect(snapshot.reading.tab).toBe('PDF');
 await expect(page.locator('#snapshot-status')).toContainText('Session exported');
 // Change the session: undo the highlight and switch away from the PDF.
 await page.locator('#undo-highlight').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','false');
 await page.locator('#workspace-cards').click();
 await page.locator('#snapshot-import').setInputFiles({name:'session.json',mimeType:'application/json',buffer:Buffer.from(raw)});
 await expect(page.locator('#snapshot-status')).toContainText('Session imported');
 await expect(page.locator('#app')).toHaveAttribute('data-tab','PDF');
 await expect(page.locator('#reader .focused mark')).toHaveCount(1);
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
});

test('imports cards, graph settings, reading position and preferences from a validated snapshot',async({page})=>{
 await page.goto('./');
 await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
 const raw=snapshotFile({
   cards:[{question:'Which city links two continents?',answer:'Istanbul',sourceId:null}],
   reading:{tab:'Cards',passageId:null,page:2},
   graph:{f:'sin(x)',g:'',xMin:-3.14,xMax:3.14,yMin:-1,yMax:1,curve:'f',soundStyle:'detailed',sweepMs:5000,timbre:'sine',level:0.4,mute:false,haptics:true,quiet:false},
   preferences:{uiLang:'tr',autoRead:true,voice:null},
 });
 await page.locator('#snapshot-import').setInputFiles({name:'session.json',mimeType:'application/json',buffer:Buffer.from(raw)});
 await expect(page.locator('#snapshot-status')).toContainText('Oturum içe aktarıldı');
 await expect(page.locator('#app')).toHaveAttribute('data-tab','Cards');
 await expect(page.locator('#card-text')).toHaveText('Which city links two continents?');
 await expect(page.locator('#mine-deck')).toHaveAttribute('aria-pressed','true');
 expect(await page.locator('html').getAttribute('lang')).toBe('tr');
 expect(await page.evaluate(()=>localStorage.getItem('signsense:auto-read'))).toBe('true');
 await page.getByRole('button',{name:'Erişilebilirlik'}).click();
 await expect(page.locator('#a11y-auto-read')).toBeChecked();
 await page.locator('#graph-mode-toggle').click();
 await expect(page.locator('#graph-panel')).toBeVisible();
 await expect(page.locator('#graph-f')).toHaveValue('sin(x)');
 await expect(page.locator('#graph-sweep')).toHaveValue('5000');
 await expect(page.locator('#graph-sound-style')).toHaveValue('detailed');
 await expect(page.locator('#graph-timbre')).toHaveValue('sine');
 await expect(page.locator('#graph-level')).toHaveValue('0.4');
 await expect(page.locator('#graph-haptics')).toBeChecked();
 await expect(page.locator('#graph-value')).toContainText('f(x) = 0.000',{timeout:15000});
});

test('a malformed or oversized snapshot is rejected without breaking the open session',async({page})=>{
 await page.goto('./');
 await expect(page.locator('#reader [data-passage]').first()).toBeAttached({timeout:20000});
 await page.locator('#reader [data-passage]').first().click();
 await page.locator('#mark').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 await page.locator('#snapshot-import').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{not json')});
 await expect(page.locator('#snapshot-status')).toContainText('Import failed');
 await expect(page.locator('#snapshot-status')).toContainText('valid JSON');
 await expect(page.locator('#reader .focused mark')).toHaveCount(1);
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 const hostile=snapshotFile({preferences:{uiLang:'en',autoRead:false,voice:null,evil:'x'}});
 await page.locator('#snapshot-import').setInputFiles({name:'hostile.json',mimeType:'application/json',buffer:Buffer.from(hostile)});
 await expect(page.locator('#snapshot-status')).toContainText('unexpected field');
 await expect(page.locator('#reader .focused mark')).toHaveCount(1);
 const huge=Buffer.alloc(210_000,'a');
 await page.locator('#snapshot-import').setInputFiles({name:'huge.json',mimeType:'application/json',buffer:huge});
 await expect(page.locator('#snapshot-status')).toContainText('too large');
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 await page.locator('#undo-highlight').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','false');
});
