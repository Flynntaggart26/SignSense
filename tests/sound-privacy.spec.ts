import {test,expect} from '@playwright/test';
test('sound UI makes no network or microphone request before consent',async({page})=>{
 if(!process.env.SOUND_BASE){test.skip(true,'Set SOUND_BASE to a fresh production preview URL.');return;}
 const requests:string[]=[];page.context().on('request',r=>requests.push(r.method()+' '+r.url()));page.context().on('websocket',w=>requests.push('WEBSOCKET '+w.url()));
 await page.addInitScript(()=>{Reflect.set(window,'micCalls',0);navigator.mediaDevices.getUserMedia=async()=>{Reflect.set(window,'micCalls',Number(Reflect.get(window,'micCalls'))+1);throw Error('unexpected');};});
 await page.goto('./');await page.getByRole('button',{name:'Sound alerts',exact:true}).click();
 expect(await page.evaluate(()=>Reflect.get(window,'micCalls'))).toBe(0);
 expect(requests.some(x=>/https?:\/\/(?!127\.0\.0\.1|localhost)/.test(x))).toBe(false);
 expect(requests.some(x=>x.startsWith('POST '))).toBe(false);
 expect(requests.some(x=>x.startsWith('WEBSOCKET '))).toBe(false);
 expect(await page.evaluate(async()=>{const names=await caches.keys();let count=0;for(const n of names)count+=(await (await caches.open(n)).keys()).length;return count;})).toBe(0);
});
