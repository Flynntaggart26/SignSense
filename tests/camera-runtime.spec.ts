import {test,expect} from '@playwright/test';
test('local vision worker processes frames, stops and restarts',async({page,context})=>{await context.grantPermissions(['camera']);await page.goto('./');await page.locator('#assist-details summary').click();for(let cycle=0;cycle<2;cycle++){await page.getByRole('button',{name:'Start camera'}).click();await expect(page.getByText('Camera on · one hand')).toBeVisible({timeout:30000});await expect.poll(async()=>Number(await page.locator('#camera-overlay').getAttribute('data-frames'))).toBeGreaterThan(0);await page.getByRole('button',{name:'Stop camera'}).click();await expect(page.getByText('Camera off · video stays on this device')).toBeVisible();}await page.getByText('Cards',{exact:true}).click();await page.keyboard.press('f');await expect(page.getByText('Ankara',{exact:true})).toBeVisible();});

test('Stop is available during permission and disposes a late grant', async ({page}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      window.addEventListener('grant', () => {
        const stream = document.createElement('canvas').captureStream();
        const track = stream.getVideoTracks()[0];
        resolve(stream);
        queueMicrotask(() => {document.body.dataset.lateTrack = track.readyState;});
      }, {once:true});
    });
  });
  await page.goto('./');
  await page.locator('#assist-details summary').click();
  await page.getByRole('button', {name:'Start camera'}).click();
  await page.getByRole('button', {name:'Stop camera'}).click();
  await page.evaluate(() => window.dispatchEvent(new Event('grant')));
  await expect(page.locator('body')).toHaveAttribute('data-late-track', 'ended');
  await expect(page.locator('#camera-video')).toHaveJSProperty('srcObject', null);
  await expect(page.locator('#camera-state')).toContainText('Camera off');
});

test('Stop releases the stream and cancels capture during vision startup', async ({page,context}) => {
  await context.grantPermissions(['camera']);
  let release!: () => void;
  const blocked = new Promise<void>(resolve => {release = resolve;});
  await page.route('**/vision/vision_bundle.cjs', async route => {
    await blocked;
    await route.continue();
  });
  await page.goto('./');
  await page.locator('#assist-details summary').click();
  const loading = page.waitForRequest('**/vision/vision_bundle.cjs');
  await page.getByRole('button', {name:'Start camera'}).click();
  await loading;
  const track = await page.locator('#camera-video').evaluateHandle(el =>
    ((el as HTMLVideoElement).srcObject as MediaStream).getVideoTracks()[0]);
  await page.getByRole('button', {name:'Collect trials'}).click();
  const capture = page.getByRole('button', {name:'Capture trial'});
  await capture.click();
  await expect(capture).toBeDisabled();
  await page.getByRole('button', {name:'Stop camera'}).click();
  release();
  await expect(capture).toBeEnabled();
  await expect(page.locator('#collect-status')).toContainText('0/75');
  expect(await track.evaluate(t => t.readyState)).toBe('ended');
  await expect(page.locator('#camera-state')).toContainText('Camera off');
});
