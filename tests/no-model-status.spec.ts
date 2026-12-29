import {test,expect} from '@playwright/test';

test('without a trained model the hand control says it is not active yet in English and Turkish',async({page})=>{
 await page.goto('./');
 const live=page.locator('#live-state');
 await expect(live).toHaveText('Not yet active — no trained model. Collect trials first.');
 await expect(page.locator('#camera-start')).toBeEnabled();
 await expect(page.locator('#gesture-pause')).toBeDisabled();
 await expect(page.locator('#dwell')).toBeDisabled();
 await page.getByRole('button',{name:'Accessibility',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('#a11y-panel')?.hidden);
 await page.locator('#a11y-ui-lang').selectOption('tr');
 await expect(live).toHaveText('Henüz aktif değil — eğitilmiş model yok. Önce deneme toplayın.');
 await expect(page.locator('#camera-start')).toBeEnabled();
});
