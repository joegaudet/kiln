// The PWA moved from /kiln/ to /kiln/app/ (FR-4 of the plan). A browser that opened Kiln at
// /kiln/ before the move has the service worker of that version, with the scope /kiln/. It answers
// /kiln/ from its cache with the old sign-in page. When the browser opens a page of that scope, it
// checks /kiln/sw.js for a new version, and gets this file. This worker deletes the cache of the
// old shell, removes its own registration, and loads each open page again from the network.
// scripts/site.test.mjs runs it in a fake worker scope.
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      // The old shell has the page at the scope, /kiln/. The shell of the app at /kiln/app/ has
      // its page at /kiln/app/, so its cache stays.
      for (const key of await caches.keys()) {
        if (!key.startsWith('kiln-shell-')) continue
        const cache = await caches.open(key)
        if (await cache.match(self.registration.scope)) await caches.delete(key)
      }
      await self.registration.unregister()
      const pages = await self.clients.matchAll({ type: 'window' })
      await Promise.all(pages.map(page => page.navigate(page.url)))
    })(),
  )
})
