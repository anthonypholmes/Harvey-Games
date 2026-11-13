/* Meadow Clubhouse: retired service worker.
 *
 * The games used to be playable on this website and kept an offline copy. They now live in the
 * App Store app. When a browser that has the old copy next goes online it picks up this file,
 * which deletes every saved copy, removes itself, and reloads open pages so they show the new
 * home page. Keep this file published so devices that have not visited for a while are cleared too.
 */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(c => c.navigate(new URL('./', self.registration.scope).href).catch(() => {}));
  })());
});
