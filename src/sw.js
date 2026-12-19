import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()

// Precarga de assets generada por VitePWA (injectManifest).
// __WB_MANIFEST incluye index.html, JS, CSS, manifest e iconos.
precacheAndRoute(self.__WB_MANIFEST)

// SPA offline: si una navegación (p. ej. /panel) falla sin red, servimos el shell precacheado.
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.mode !== 'navigate') return

  event.respondWith(
    fetch(request).catch(async () => {
      const cachedShell = await caches.match('/index.html', { ignoreSearch: true })
      if (cachedShell) return cachedShell
      return new Response('Sin conexión', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    })
  )
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'Registro emocional'
  const options = {
    body: data.body || '¿Cómo te sientes ahora? Tómate un momento para registrarlo.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: data.tag || 'emotion-reminder',
    renotify: true,
    data: {
      url: data.url || '/',
    },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification?.data?.url || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.focus().then(() => {
            if ('navigate' in client) return client.navigate(targetUrl)
            return client
          })
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    })
  )
})
