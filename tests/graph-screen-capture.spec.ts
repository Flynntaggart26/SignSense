import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('capture graph panel desktop and mobile layouts',async({page})=>{
 await mkdir('artifacts',{recursive:true});
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('./');await page.keyboard.press('m');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 await page.screenshot({path:'artifacts/graph-desktop.png',fullPage:true});
 await page.setViewportSize({width:320,height:800});
 await page.waitForTimeout(250);
 await page.screenshot({path:'artifacts/graph-mobile.png',fullPage:true});
 const overflow=await page.evaluate(()=>({width:document.documentElement.scrollWidth,innerWidth,items:[...document.querySelectorAll('*')].map(e=>({tag:e.tagName,id:(e as HTMLElement).id,cls:(e as HTMLElement).className,right:e.getBoundingClientRect().right})).filter(e=>e.right>innerWidth+1).slice(0,20)}));console.log('MOBILE OVERFLOW',overflow);expect(overflow.width<=overflow.innerWidth).toBe(true);
});
