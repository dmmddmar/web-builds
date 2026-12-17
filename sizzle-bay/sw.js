const key = 'sizzle-bay-static-0.1.0-b'
const files = ['./','./index.html','./icon.svg','./manifest.webmanifest','./game.css','./fonts/lilita.woff2','./fonts/nunito.woff2','./js/art.js','./js/audio.js','./js/bay.js','./js/game.js']
const known = new Set(files.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(key).then(cache => cache.addAll(files)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sizzle-bay-static-') && k !== key).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !known.has(request.url)) return
  event.respondWith(caches.open(key).then(cache => cache.match(request)).then(hit => hit || fetch(request)))
})
