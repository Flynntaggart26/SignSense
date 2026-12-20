import {test,expect} from '@playwright/test';
test('single switch enters graph controls and returns to reading',async({page})=>{
 await page.clock.install();await page.goto('./');await page.getByRole('button',{name:'Start switch control'}).click();
 const choice=page.locator('#switch-choice');
 async function select(label:string){for(let i=0;i<20&&!(await choice.innerText()).includes(label);i++)await page.clock.runFor(1000);await expect(choice).toContainText(label);await page.keyboard.press('Space');}
 await select('Workspaces');await select('Graph exploration');
 await expect(page.locator('#graph-panel')).toBeVisible();await expect(page.locator('.workspace')).toHaveAttribute('inert','');
 await expect(choice).toContainText('Previous point');
 const labels:string[]=[];for(let i=0;i<6;i++){labels.push(await choice.innerText());await page.clock.runFor(1000);}expect(labels).toHaveLength(6);expect(labels).toContain('Pause');
 await select('Reading');await expect(page.locator('#graph-panel')).toBeHidden();await expect(page.locator('.workspace')).toBeVisible();
});
test('M shortcut follows Study shortcuts setting and ignores editable or composing input',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Access'}).click();await page.getByLabel('Study shortcuts').uncheck();await page.getByRole('button',{name:'Close'}).click();await page.keyboard.press('m');await expect(page.locator('#graph-panel')).toBeHidden();
 await page.getByRole('button',{name:'Access'}).click();await page.getByLabel('Study shortcuts').check();await page.getByRole('button',{name:'Close'}).click();
 await page.locator('#paste-text').click();await page.locator('#passage-text').press('m');await expect(page.locator('#graph-panel')).toBeHidden();
});
