import {expect,test} from '@playwright/test';

test('runs the local YAMNet model and rejects a corrupt manifest',async({page})=>{
  test.setTimeout(120_000);
  await page.goto('./');
  const result=await page.evaluate(async()=>{
    const {openModel}=await import('./src/sound/model.ts');
    const {default:reference}=await import('./tests/fixtures/sound-reference.json');
    const model=await openModel(new URL('./sound/',document.baseURI));
    const cases={silence:new Float32Array(15600),impulse:new Float32Array(15600),sine440:new Float32Array(15600)};
    cases.impulse[7800]=1;
    for(let i=0;i<15600;i++)cases.sine440[i]=0.2*Math.sin(2*Math.PI*440*i/16000);
    const errors:Record<string,{score:number,cosine:number}>= {};
    for(const [name,pcm] of Object.entries(cases)){
      const r=await model.infer(pcm), expected=reference.cases[name as keyof typeof reference.cases];
      const maxScore=Math.max(...Array.from(r.scores,(value,index)=>Math.abs(value-expected.scores[index])));
      const dot=Array.from(r.embedding,(value,index)=>value*expected.embedding[index]).reduce((a,b)=>a+b,0);
      const norm=(v:number[])=>Math.sqrt(v.reduce((a,b)=>a+b*b,0));
      errors[name]={score:maxScore,cosine:dot/(norm(Array.from(r.embedding)) * norm(expected.embedding))};
    }
    await model.close();
    const labels=await (await fetch('./sound/yamnet_class_map.csv')).text();
    return {errors,labels:labels.trim().split(/\r?\n/).length};
  });
  expect(result.labels).toBe(522);
  for(const error of Object.values(result.errors)){
    expect(error.score).toBeLessThanOrEqual(0.001);
    expect(error.cosine).toBeGreaterThanOrEqual(0.999);
  }
  await page.route('**/sound/manifest.json',r=>r.fulfill({json:{version:0}}));
  await expect(page.evaluate(async()=>{
    const {openModel}=await import('./src/sound/model.ts');
    return openModel(new URL('./sound/',document.baseURI));
  })).rejects.toThrow();
});
