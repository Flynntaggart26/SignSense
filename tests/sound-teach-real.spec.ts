import {expect,test} from '@playwright/test';

test('real worker fits three oscillator examples and applies profile to live inference',async({page})=>{
 test.setTimeout(180000);
 await page.addInitScript(()=>{
  let grants=0,stops=0;
  Object.defineProperty(window,'__teachCaptureStats',{get:()=>({grants,stops})});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   grants++;const context=new AudioContext({sampleRate:16000}),oscillator=context.createOscillator(),gain=context.createGain(),destination=context.createMediaStreamDestination();
   oscillator.frequency.value=440;gain.gain.value=grants===1?0:0.2;oscillator.connect(gain);gain.connect(destination);oscillator.start();
   const stream=destination.stream;for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{stops++;stop();};}
   return stream;
  }}});
 });
 await page.goto('./');
 await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 await page.getByRole('button',{name:'Teach a sound',exact:true}).click();
 await expect(page.locator('#teach-status')).toContainText('Ready.',{timeout:120000});
 await page.getByRole('button',{name:'Sample background',exact:true}).click();
 await expect(page.locator('#teach-status')).toContainText('Background captured', {timeout:15000});
 for(let i=1;i<=3;i++){
  await page.getByRole('button',{name:`Capture example ${i}`,exact:true}).click();
  await expect(page.locator('#teach-status')).toContainText(`Example ${i} of 3 captured`,{timeout:15000});
 }
 await page.getByRole('button',{name:'Test sound',exact:true}).click();
 await expect(page.locator('#teach-status')).toContainText('Sound verified',{timeout:15000});
 await page.locator('#teach-save').check();
 await page.getByRole('button',{name:'Use this sound',exact:true}).click();
 await expect(page.locator('#teach-status')).toContainText('active for this session');
 await expect(page.locator('#profile-status')).toHaveText('Saved Doorbell on this device.');
 await page.getByRole('button',{name:'Cancel training',exact:true}).click();
 await page.locator('.sound-category[value="personal"]').check();
 await page.locator('#sound-dev-trial').check();
 await page.locator('#sound-kind').selectOption('personal');
 await page.getByRole('button',{name:'Start listening',exact:true}).click();
 await expect(page.locator('#sound-alert-title')).toHaveText('Possible match',{timeout:15000});
 await page.getByRole('button',{name:'Stop listening',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=> (window as unknown as {__teachCaptureStats:{grants:number;stops:number}}).__teachCaptureStats)).toEqual({grants:6,stops:6});
});

test('an accepted profile stays session only when on-device saving is denied',async({page})=>{
 test.setTimeout(150000);
 await page.addInitScript(()=>{
  let grants=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{grants++;const context=new AudioContext({sampleRate:16000}),oscillator=context.createOscillator(),gain=context.createGain(),destination=context.createMediaStreamDestination();oscillator.frequency.value=440;gain.gain.value=grants===1?0:0.2;oscillator.connect(gain);gain.connect(destination);oscillator.start();return destination.stream;}}});
 });
 await page.goto('./');await page.getByRole('button',{name:'Sound alerts',exact:true}).click();await page.getByRole('button',{name:'Teach a sound',exact:true}).click();
 await expect(page.locator('#teach-status')).toContainText('Ready.',{timeout:120000});
 await page.getByRole('button',{name:'Sample background',exact:true}).click();await expect(page.locator('#teach-status')).toContainText('Background captured',{timeout:15000});
 for(let i=1;i<=3;i++){await page.getByRole('button',{name:`Capture example ${i}`,exact:true}).click();await expect(page.locator('#teach-status')).toContainText(`Example ${i} of 3 captured`,{timeout:15000});}
 await page.getByRole('button',{name:'Test sound',exact:true}).click();await expect(page.locator('#teach-status')).toContainText('Sound verified',{timeout:15000});
 await page.locator('#teach-save').check();await page.evaluate(()=>Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){throw new DOMException('denied','SecurityError');}}}));
 await page.getByRole('button',{name:'Use this sound',exact:true}).click();await expect(page.locator('#profile-status')).toHaveText('Session only. Could not save this profile on this device.');
 await expect(page.locator('#teach-status')).toContainText('active for this session');
 await page.getByRole('button',{name:'Cancel training',exact:true}).click();await page.locator('.sound-category[value="personal"]').check();await page.locator('#sound-dev-trial').check();await page.getByRole('button',{name:'Start listening'}).click();
 await expect(page.locator('#sound-state')).toHaveText('Listening',{timeout:15000});await page.getByRole('button',{name:'Stop listening'}).click();
});
