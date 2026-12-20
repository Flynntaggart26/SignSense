import {expect,test} from '@playwright/test';

test('runs the local YAMNet model and rejects a corrupt manifest',async({page})=>{
  test.setTimeout(120_000);
  await page.goto('./');
  const result=await page.evaluate(async()=>{
    const {openModel}=await import('./src/sound/model.ts');
    const model=await openModel(new URL('./sound/',document.baseURI));
    const r=await model.infer(new Float32Array(15600));
    await model.close();
    const labels=await (await fetch('./sound/yamnet_class_map.csv')).text();
    return {sizes:[r.scores.length,r.embedding.length],labels:labels.trim().split(/\r?\n/).length};
  });
  expect(result.sizes).toEqual([521,1024]);
  expect(result.labels).toBe(522);
  await page.route('**/sound/manifest.json',r=>r.fulfill({json:{version:0}}));
  await expect(page.evaluate(async()=>{
    const {openModel}=await import('./src/sound/model.ts');
    return openModel(new URL('./sound/',document.baseURI));
  })).rejects.toThrow();
});
