const CACHE_NAME="qscans-shell-v1";
const APP_SHELL=["/","/manifest.webmanifest","/offline.html","/icons/qscans.svg"];
self.addEventListener("install",event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);try{await cache.addAll(APP_SHELL);const response=await fetch("/");if(response.ok){const html=await response.clone().text();await cache.put("/",response);const assets=[...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)].map(match=>match[1]);if(assets.length)await cache.addAll(assets);}}catch(error){console.warn("QScans shell precache incomplete",error);}await self.skipWaiting();})());});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put("/",copy));}return response;}).catch(()=>caches.match("/").then(response=>response||caches.match("/offline.html"))));
  return;
 }
 if(request.destination==="script"||request.destination==="style"||request.destination==="image"||request.destination==="font"||url.pathname.startsWith("/assets/")){
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}return response;})));
 }
});