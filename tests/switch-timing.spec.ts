import {test,expect} from '@playwright/test'
test('R5 timing is reversible without capture',async({page})=>{
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{
    document.documentElement.dataset.capture='yes'
    throw new Error('unexpected capture')
  }})
  await page.goto('./')
  await page.getByRole('button',{name:'Access',exact:true}).click()
  const delay=page.getByLabel('Extra time after a choice')
  await expect(delay).toHaveValue('0')
  await delay.selectOption('2000')
  await page.click('#access-reset')
  await expect(delay).toHaveValue('0')
  await expect(page.locator('html')).not.toHaveAttribute('data-capture','yes')
})
