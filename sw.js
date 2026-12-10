self.addEventListener('install',function(){ self.skipWaiting(); });
self.addEventListener('activate',function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin) return;
  e.respondWith(fetch(r).catch(function(){ return new Response('Sin conexión. Vuelve a abrir VOLKA cuando tengas internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){ if('focus' in l[i]) return l[i].focus(); }
    if(self.clients.openWindow) return self.clients.openWindow('./');
  }));
});

self.addEventListener('push',function(e){
  var d={}; try{ var j=e.data?e.data.json():{}; d=j.data||j.notification||j||{}; }catch(x){ try{ d={body:e.data.text()}; }catch(y){} }
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){ if(l[i].visibilityState==='visible') return; }
    return self.registration.showNotification(d.title||'VOLKA Canarias',{body:d.body||'Tienes novedades en VOLKA',tag:d.tag||'volka',renotify:true,icon:'icon-192.png',badge:'icon-192.png'});
  }));
});
