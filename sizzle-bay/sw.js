const version = '0.1.4'
const key = 'sizzle-bay-static-' + version
const scripts = ['index.html','game.css','js/art.js','js/audio.js','js/bay.js','js/tutorial.js','js/game.js']
const files = ['./','./index.html','./icon.svg','./art/dishes-v013.webp','./manifest.webmanifest','./fonts/lilita.woff2','./fonts/nunito.woff2', ...scripts.map(path => './' + path + '?v=' + version)]
const known = new Set(files.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(key).then(cache => cache.addAll([...known].map(path => new Request(path, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sizzle-bay-static-') && k !== key).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !known.has(request.url)) return
  event.respondWith(caches.open(key).then(cache => cache.match(request)).then(hit => hit || fetch(request)))
})
