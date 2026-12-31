const CACHE = 'roamo-static-v10'
const CORE = ['/', '/static/styles.css', '/static/app.js', '/static/destinations.js', '/static/image.js', '/static/composition.js', '/icon.svg', '/manifest.webmanifest']
const IMAGE_HOSTS = ['images.unsplash.com', 'images.weserv.nl', 'commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('roamo-static-') && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

async function fetchDestinationImage(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const requestUrl = new URL(request.url)
  const source = requestUrl.hostname === 'images.weserv.nl' ? requestUrl.searchParams.get('url') : request.url
  const candidates = [request.url]
  if (source) {
    const absolute = source.startsWith('http://') || source.startsWith('https://') ? source : `https://${source}`
    const proxy = `https://images.weserv.nl/?url=${encodeURIComponent(source)}&output=webp`
    const retry = new URL(absolute)
    retry.searchParams.set('retry', '1')
    candidates.push(proxy, absolute, retry.toString())
  }
  const uniqueCandidates = [...new Set(candidates)]
  for (let index = 0; index < uniqueCandidates.length; index += 1) {
    try {
      const response = await fetch(uniqueCandidates[index], { cache: index > 1 ? 'no-store' : 'default' })
      if (!response.ok) continue
      const copy = response.clone()
      const cache = await caches.open(CACHE)
      await cache.put(request, copy)
      return response
    } catch (error) {
      // Try the next public image route before returning a failure to the page.
    }
  }
  return fetch(request)
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')))
    return
  }
  if (url.origin === self.location.origin) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone()
        caches.open(CACHE).then((cache) => cache.put(request, copy))
      }
      return response
    }).catch(() => caches.match(request)))
    return
  }
  if (IMAGE_HOSTS.includes(url.hostname)) {
    event.respondWith(fetchDestinationImage(request))
    return
  }
  if (url.hostname === 'staticimgly.com') {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok || response.type === 'opaque') {
        const copy = response.clone()
        caches.open(CACHE).then((cache) => cache.put(request, copy))
      }
      return response
    })))
  }
})
