import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('./');await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible({timeout:20000})});
test('browser shortcuts and opt-out',async({page})=>{
 const canceled=await page.evaluate(()=>[{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{repeat:true}].map(init=>!document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'h',bubbles:true,cancelable:true,...init}))));
 expect(canceled).toEqual([false,false,false,false,false]);
 const open=page.getByRole('button',{name:'Access',exact:true});await open.click();await page.getByLabel('Study shortcuts').uncheck();await page.keyboard.press('Escape');await expect(open).toBeFocused();await page.keyboard.press('h');await expect(page.locator('#reader mark')).toHaveCount(0);
});
test('high contrast preserves a visible highlight treatment',async({page})=>{
 await page.getByRole('button',{name:'Highlight passage',exact:true}).click();
 await page.getByRole('button',{name:'Access',exact:true}).click();
 await page.getByLabel('High contrast',{exact:true}).check();
 await page.keyboard.press('Escape');
 const treatment=await page.locator('#reader mark').first().evaluate(el=>{
  const style=getComputedStyle(el);
  return style.textDecorationLine.includes('underline') || (style.outlineStyle!=='none' && parseFloat(style.outlineWidth)>0) || (style.borderBottomStyle!=='none' && parseFloat(style.borderBottomWidth)>0);
 });
 expect(treatment).toBe(true);
});
