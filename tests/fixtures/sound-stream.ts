import type {Page} from '@playwright/test';

/** Feeds quiet PCM into the production inference worker without opening hardware. */
export async function installMic(page:Page){
 await page.addInitScript(()=>{
  Reflect.set(window,'micCalls',0);
  const media=navigator.mediaDevices;
  media.getUserMedia=async()=>{Reflect.set(window,'micCalls',Number(Reflect.get(window,'micCalls'))+1);const context=new AudioContext({sampleRate:16000}),destination=context.createMediaStreamDestination(),oscillator=context.createOscillator();oscillator.frequency.value=880;oscillator.connect(destination);oscillator.start();return destination.stream;};
 });
}
