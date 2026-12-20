/** Explicitly install and verify this build's static cache. */
export async function prepareOffline(): Promise<'ready'|'unavailable'> {
  if (!('serviceWorker' in navigator) || !isSecureContext) return 'unavailable';
  try {
    const base = new URL('.', document.baseURI);
    const registration = await navigator.serviceWorker.register(new URL('sound-sw.js', base), {scope: base.pathname});
    await navigator.serviceWorker.ready;
    const response = await fetch(new URL('sound-cache.json', base), {cache:'no-store'});
    if (!response.ok) return 'unavailable';
    const manifest = await response.json() as {version?:string;files?:string[]};
    if (typeof manifest.version!=='string' || !Array.isArray(manifest.files) || !manifest.files.length) return 'unavailable';
    const cacheName = `signsense-sound-${manifest.version}`;
    const cache = await caches.open(cacheName);
    for (const file of manifest.files) if (!await cache.match(new URL(file, base))) return 'unavailable';
    return registration.active ? 'ready' : 'unavailable';
  } catch { return 'unavailable'; }
}
