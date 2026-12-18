const name = "puffroot-express-0.2.6-d1f513b781bf"
const files = [
  "./index.html","./play.css","./icon.svg","./manifest.webmanifest",
  "./assets/nunito.woff2","./assets/lilita.woff2","./assets/glove.svg",
  "./js/farm.js","./js/crops.js","./js/art.js","./js/valley.js","./js/sound.js","./js/view.js","./js/panels.js","./js/tutorial.js","./js/play.js"
]
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(name).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))
})
async function activate() {
  const prior = (await caches.keys()).filter(key=>key!==name && key.startsWith("puffroot-express-"))
  await self.clients.claim()
  if (!prior.length) return
  await Promise.all(prior.map(key=>caches.delete(key)))
  const page = new URL(files[0],self.location.href)
  const release = name.split("-")[2]
  for (const client of await self.clients.matchAll({type:"window"})) {
    const target = new URL(client.url)
    if (target.pathname===page.pathname && target.searchParams.get("v")===release) {
      client.navigate(target.href).catch(()=>{})
    }
  }
}
self.addEventListener("activate",event=>event.waitUntil(activate()))
self.addEventListener("fetch",event=>{
  if (event.request.method!=="GET") return
  const url = new URL(event.request.url)
  if (url.origin!==self.location.origin) return
  const file = url.pathname===new URL("./",self.location.href).pathname ? "./index.html" : files.find(item=>new URL(item,self.location.href).pathname===url.pathname)
  if (!file) return
  event.respondWith(caches.open(name).then(cache=>cache.match(file)).then(hit=>hit || fetch(event.request)))
})
