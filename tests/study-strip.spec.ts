import {test,expect} from '@playwright/test';
import {installMic} from './fixtures/sound-stream';
for(const exit of ['#graph-mode-toggle','#workspace-lecture','#switch-start','#demo-start','#camera-start','#voice-play','hidden','#strip-stop']){
 test('R2 R3 R5 '+exit,async({page})=>{
  await installMic(page);
  await page.goto('./');
  await page.evaluate(()=>{
    const media=navigator.mediaDevices, acquire=media.getUserMedia.bind(media);
    media.getUserMedia=async constraints=>{
      if(constraints?.video)throw new DOMException('No test camera','NotFoundError');
      const stream=await acquire(constraints);
      Reflect.set(window,'micTrack',stream.getAudioTracks()[0]);
      return stream;
    };
    const send=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(message,options){
      if(message?.type==='pcm-port') Reflect.set(window,'testHit',()=>this.dispatchEvent(
        new MessageEvent('message',{data:{type:'hit',session:message.session,hit:{kind:'bell',at:performance.now()}}})
      ));
      return Reflect.apply(send,this,options===undefined?[message]:[message,options]);
    } as Worker['postMessage'];
  });
  await page.click('#sound-open');
  await expect(page.locator('#study-with-alerts')).toBeDisabled();
  await page.check('#sound-dev-trial');await page.click('#sound-start');
  await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:120000});
  await page.click('#study-with-alerts');await page.click('#workspace-cards');await page.click('#workspace-pdf');
  if(exit==='#strip-stop'){
    await page.click('#strip-settings');
    await expect(page.locator('#sound-state')).toHaveText('Listening');
    await page.click('#study-with-alerts');
  }
  const p=page.locator('#reader [aria-current=true]');await p.focus();
  const id=await p.getAttribute('data-passage');
  await expect(page.locator('#study-strip #sound-alert')).toHaveCount(1);
  await page.evaluate(()=>Reflect.get(window,'testHit')());
  await expect(page.locator('#study-strip #sound-alert')).toBeVisible();
  await expect(p).toBeFocused();await expect(p).toHaveAttribute('data-passage',id!);
  if(exit==='#strip-stop'){
    await page.setViewportSize({width:320,height:640});
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await expect(page.locator('#strip-stop')).toBeInViewport({ratio:1,timeout:1500});
    await expect(page.locator('#sound-alert-title')).toBeInViewport({ratio:1,timeout:1500});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  }
  if(exit==='#camera-start')await page.click('#assist-details summary');
  if(exit==='#voice-play')await page.click('#read-aloud');
  if(exit==='hidden')await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'))});
  else await page.locator(exit).dispatchEvent('click');
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'micTrack')?.readyState)).toBe('ended');
  // The demo replaces the desk. Restore it before checking the original controls.
  if(exit==='#demo-start')await page.click('#tour-stop');
  await expect(page.locator('#study-strip')).toBeHidden();
  await expect(page.locator('#sound-stop')).toBeDisabled();
  expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(1);
 });
}

