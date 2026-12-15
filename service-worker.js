const PREFIX = 'geneblue-engineering:' + new URL(self.registration.scope).pathname + ':';
const CACHE = PREFIX + 'v1.1.0';
const ASSETS = [
  './','./index.html','./styles/main.css','./manifest.webmanifest','./icons/brand.svg','./icons/blueprint.svg',
  './icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png',
  './scripts/app.js','./scripts/registry.js','./scripts/storage.js',
  './scripts/firebase-config.js','./scripts/account-sync.js','./scripts/sync-model.js',
  './calculators/math.js','./calculators/conversion.js','./calculators/glass.js','./calculators/price.js','./calculators/engineering.js',
  './data/units.js','./data/materials.js',
  './components/icons.js','./components/html.js','./components/screens.js','./components/tool-view.js','./components/diagrams.js'
];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if (request.method!=='GET' || url.origin!==self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const offlineRoute=new URL('./index.html',self.registration.scope);
  if (request.mode==='navigate') {
    event.respondWith(fetch(request).catch(()=>caches.open(CACHE).then(cache=>cache.match(offlineRoute))));
  } else {
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(request).then(response=>response??fetch(request))));
  }
});
