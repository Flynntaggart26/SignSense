import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('graph panel passes WCAG AA checks at desktop and mobile widths',async({page})=>{
 await page.goto('./');await page.keyboard.press('m');
 await expect(page.locator('#graph-value')).toContainText('f(x)',{timeout:15000});
 for(const viewport of [{width:1440,height:900},{width:320,height:800}]){
  await page.setViewportSize(viewport);
  const results=await new AxeBuilder({page}).include('#graph-panel').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
 }
});
