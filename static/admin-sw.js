// Cache only versioned admin assets. Never cache customer, auth or receipt responses.
const CACHE = "burando-admin-v9";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("burando-admin-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !/^\/static\/(admin(?:-v7|-workspace|-notifications)?\.(?:css|js)|burando-admin-\d+\.png)$/.test(
      url.pathname,
    )
  )
    return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          !response.headers.get("content-type")?.includes("text/html")
        ) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE).then((cache) => cache.put(request, copy)),
          );
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error()),
  );
});
// Always display the generic, encrypted notification. No customer data on a lock screen.
self.addEventListener('push',event=>{
  let msg={};try{msg=event.data.json();}catch{}
  const allowed={order:'Yangi buyurtma',feedback:'Yangi izoh',receipt:'Yangi chek'};
  event.waitUntil(self.registration.showNotification('BURANDO',{
    body:allowed[msg.kind]||'Yangi xabar',tag:'burando-'+String(msg.event||'new').slice(0,24),
    icon:'/static/burando-admin-192.png',silent:false,data:{feedback:msg.kind==='feedback'}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const url=new URL('/admin'+(event.notification.data?.feedback?'#feedback':'#inbox'),self.location.origin);
  event.waitUntil((async()=>{
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
      if(new URL(client.url).pathname==='/admin'){
        await client.focus();client.postMessage({burandoInbox:url.hash});return;
      }
    }
    return self.clients.openWindow(url.href);
  })());
});
