// Each version keeps HTML and its hashed chunks together. Let old tabs close
// before switching caches. Never cache API calls or third-party travel data.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(FILES.map((path) => new Request(path, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('tripwise-') && name !== VERSION) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Always reach the currently released HTML online, including when the owner
  // restores a version from before TripWise had a service worker.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        let response
        try {
          response = await fetch(request, { cache: 'no-cache', signal: AbortSignal.timeout(4500) })
          if (response.ok) return response
        } catch {
          /* A previously installed shell can still run offline. */
        }
        return (await caches.match('/index.html', { cacheName: VERSION })) ?? response ?? Response.error()
      })(),
    )
    return
  }
  if (!FILES.includes(url.pathname) || url.pathname === '/index.html') return
  event.respondWith(
    caches.open(VERSION).then(async (cache) => (await cache.match(url.pathname)) || fetch(request)),
  )
})
