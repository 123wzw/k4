import { precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { CacheFirst, StaleWhileRevalidate, NetworkFirst } from 'workbox-strategies'
import { clientsClaim } from 'workbox-core'

declare const self: any

void self.skipWaiting()
clientsClaim()

precacheAndRoute(self.__WB_MANIFEST)

registerRoute(
  ({ request }) => request.destination === 'script' || request.destination === 'style',
  new StaleWhileRevalidate({
    cacheName: 'assets-cache',
  })
)

registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'images-cache',
    plugins: [
      {
        cacheWillUpdate: async ({ response }) => {
          if (response && response.status === 200) {
            const contentType = response.headers.get('content-type') || ''
            if (contentType.startsWith('image/')) {
              return response
            }
          }
          return null
        },
      },
    ],
  })
)

registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'fonts-cache',
  })
)

registerRoute(
  ({ url }) => url.origin === location.origin,
  new NetworkFirst({
    cacheName: 'pages-cache',
    networkTimeoutSeconds: 3,
  })
)

self.addEventListener('fetch', (event: any) => {
  const url = new URL(event.request.url)
  
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request)
          const cache = await caches.open('api-cache')
          cache.put(event.request, networkResponse.clone())
          return networkResponse
        } catch {
          const cachedResponse = await caches.match(event.request)
          if (cachedResponse) {
            return cachedResponse
          }
          return new Response(JSON.stringify({ error: 'Offline mode' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          })
        }
      })()
    )
  }
})

self.addEventListener('message', (event: any) => {
  const data = event.data as { type?: string; url?: string }
  
  if (data && data.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  }
  
  if (data && data.type === 'CACHE_IMAGE' && data.url) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open('images-cache')
        try {
          const response = await fetch(data.url!)
          if (response.ok) {
            await cache.put(data.url!, response)
          }
        } catch (e) {
          console.error('Failed to cache image:', e)
        }
      })()
    )
  }
  
  if (data && data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      (async () => {
        const cacheNames = await caches.keys()
        await Promise.all(
          cacheNames.map((name) => caches.delete(name))
        )
      })()
    )
  }
})
