'use strict';
// Cache only an offline notice. Reservations and admin data must always be online.
const CACHE='espaco-vf-offline-v1';
const OFFLINE=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.add(new Request(OFFLINE,{cache:'reload'}));await self.skipWaiting()})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith('espaco-vf-offline-')&&key!==CACHE)await caches.delete(key)}await self.clients.claim()})());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||event.request.mode!=='navigate'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  event.respondWith(fetch(event.request).catch(async()=>await caches.match(OFFLINE)||Response.error()));
});
