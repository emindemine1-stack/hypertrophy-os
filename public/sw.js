// HYPERTROPHY OS — Network-First Auto-Updating Service Worker
// Ensures every friend's installed iPhone/Android PWA receives updates automatically
// while remaining usable offline inside basement gyms. Never touches IndexedDB data.

const CACHE_NAME = 'hypertrophy-os-shell-v53'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(['./', './index.html', './manifest.webmanifest']))
      .catch(() => undefined)
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // Only cache same-origin app assets; let external APIs (Open Food Facts / USDA) go directly to network
  if (url.origin !== self.location.origin) return

  const isHtmlNav =
    request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')

  event.respondWith(
    fetch(isHtmlNav ? new Request(request.url, { cache: 'no-store' }) : request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        if (request.mode === 'navigate') {
          const fallback = await caches.match('./index.html')
          if (fallback) return fallback
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' })
      })
  )
})
