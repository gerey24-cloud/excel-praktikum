// Regenerate VERSION whenever a deployed app asset changes.
const VERSION = "excel-praktikum-20261231-33cases-review1";
const BASE=new URL("./",self.location.href);
const PREFIX="excel-praktikum:"+BASE.pathname+":";
const CACHE=PREFIX+VERSION;
const FILES=['index.html', 'style.css', 'cases.js', 'logic.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'].map(f=>new URL(f,BASE).href);
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(FILES.map(url=>new Request(url,{cache:"reload"})));
 await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname))return;
 if(event.request.mode==="navigate"){
  if(url.pathname!==BASE.pathname&&url.pathname!==new URL("index.html",BASE).pathname)return;
  event.respondWith(caches.open(CACHE).then(async c=>await c.match(new URL("index.html",BASE).href)||fetch(event.request)));
 }else if(FILES.includes(url.href)){
  event.respondWith(caches.open(CACHE).then(async c=>await c.match(url.href)||fetch(event.request)));
 }
});

