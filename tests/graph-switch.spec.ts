import {test,expect} from '@playwright/test';
test('single switch enters graph controls and returns to reading',async({page})=>{
 await page.clock.install();await page.goto('./');await page.getByRole('button',{name:'Start switch control'}).click();
 const choice=page.locator('#switch-choice');
 async function select(label:string){for(let i=0;i<100;i++){const current=await choice.innerText();if(current.includes(label)){await page.keyboard.press('Space');return}if(current.includes('More choices'))await page.keyboard.press('Space');await page.clock.runFor(100);}throw new Error(`Switch did not show ${label}`)}
 await select('Workspaces');await select('Graph exploration');
 await expect(page.locator('#graph-panel')).toBeVisible();await expect(page.locator('.workspace')).toHaveAttribute('inert','');await select('Points');await select('Previous point');
 await select('Reading');await expect(page.locator('#graph-panel')).toBeHidden();await expect(page.locator('.workspace')).toBeVisible();
});
test('M shortcut follows Study shortcuts setting and ignores editable or composing input',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Access',exact:true}).click();await page.getByLabel('Study shortcuts').uncheck();await page.getByRole('button',{name:'Close'}).click();await page.keyboard.press('m');await expect(page.locator('#graph-panel')).toBeHidden();
 await page.getByRole('button',{name:'Access',exact:true}).click();await page.getByLabel('Study shortcuts').check();await page.getByRole('button',{name:'Close'}).click();
 await page.locator('#paste-text').click();await page.locator('#passage-text').press('m');await expect(page.locator('#graph-panel')).toBeHidden();
});
