import { expect, test } from '@playwright/test';

test('stores one validated profile, checks model identity and forgets it', async ({ page }) => {
  await page.goto('./');
  const result = await page.evaluate(async () => {
    const store = await import('./src/sound/store.ts');
    const center = new Float32Array(1024);
    const background = new Float32Array(1024);
    center[0] = 1;
    background[1] = 1;
    const profile = { center, background, threshold: 0.8 };
    const initial = await store.load('model-v1');
    await store.save({ schema: 1, model: 'model-v1', name: 'bell', kind: 'bell', profile });
    const matching = await store.load('model-v1');
    const mismatch = await store.load('model-v2');
    await store.forget();
    const afterForget = await store.load('model-v1');
    return { initial, matching, mismatch, afterForget };
  });

  expect(result.initial).toBeNull();
  expect(result.matching).toMatchObject({ schema: 1, model: 'model-v1', name: 'bell', kind: 'bell', profile: { threshold: 0.8 } });
  expect(result.mismatch).toBeNull();
  expect(result.afterForget).toBeNull();
});

test('rejects invalid records and never returns incompatible persisted data', async ({ page }) => {
  await page.goto('./');
  const result = await page.evaluate(async () => {
    const store = await import('./src/sound/store.ts');
    await store.load('model-v1');
    const center = new Float32Array(1024);
    const background = new Float32Array(1024);
    center[0] = background[1] = 1;
    const base = { schema: 1 as const, model: 'model-v1', name: 'bell', kind: 'bell' as const, profile: { center, background, threshold: 0.8 } };
    let invalidSaveRejected = false;
    try { await store.save({ ...base, profile: { ...base.profile, threshold: 1.1 } }); } catch { invalidSaveRejected = true; }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('signsense-sounds-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('profiles', 'readwrite');
    tx.objectStore('profiles').put({ ...base, schema: 2 }, 'current');
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return { invalidSaveRejected, incompatibleLoad: await store.load('model-v1') };
  });
  expect(result.invalidSaveRejected).toBe(true);
  expect(result.incompatibleLoad).toBeNull();
});

test('reports storage denial without throwing from the session caller', async ({ page }) => {
  await page.goto('./');
  const denied = await page.evaluate(async () => {
    const store = await import('./src/sound/store.ts');
    Object.defineProperty(window, 'indexedDB', { configurable: true, value: { open() { throw new DOMException('denied', 'SecurityError'); } } });
    const center = new Float32Array(1024);
    const background = new Float32Array(1024);
    center[0] = background[1] = 1;
    try {
      await store.save({ schema: 1, model: 'model-v1', name: 'bell', kind: 'bell', profile: { center, background, threshold: 0.8 } });
      return false;
    } catch { return true; }
  });
  expect(denied).toBe(true);
});
