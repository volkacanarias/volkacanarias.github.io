self.addEventListener('install',function(){ self.skipWaiting(); });
self.addEventListener('activate',function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin) return;
  e.respondWith(fetch(r,{cache:'no-store'}).catch(function(){ return new Response('Sin conexión. Vuelve a abrir VOLKA cuando tengas internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close(); var go=(e.notification.data&&e.notification.data.go)||'';
  if(go==='stats'){ e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){ for(var i=0;i<l.length;i++){ if(/stats\.html/.test(l[i].url)&&'focus' in l[i]) return l[i].focus(); } return self.clients.openWindow('./stats.html#tar'); })); return; }
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){ if('focus' in l[i]){ var cl=l[i]; return cl.focus().then(function(c2){ try{ (c2||cl).postMessage({type:'go',go:go}); }catch(x){} }); } }
    if(self.clients.openWindow) return self.clients.openWindow('./'+(go?'?go='+encodeURIComponent(go):''));
  }));
});

var AVC='volka-av';
self.addEventListener('message',function(e){
  var d=e.data; if(!d||d.type!=='avs'||!d.map) return;
  e.waitUntil(caches.open(AVC).then(function(c){ return Promise.all(Object.keys(d.map).slice(0,80).map(function(u){ var v=d.map[u]; if(typeof v!=='string'||!/^data:image\/jpeg;base64,/.test(v)||v.length>60000||!/^[A-Za-z0-9_-]{1,40}$/.test(u)) return null; return c.put('/__av/'+u,new Response(v)); })); }));
});
function avFor(uid){ if(!uid||!/^[A-Za-z0-9_-]{1,40}$/.test(uid)) return Promise.resolve(''); return caches.open(AVC).then(function(c){ return c.match('/__av/'+uid); }).then(function(r){ return r?r.text():''; }).catch(function(){ return ''; }); }
self.addEventListener('push',function(e){
  var d={}; try{ var j=e.data?e.data.json():{}; d=j.data||j.notification||j||{}; }catch(x){ try{ d={body:e.data.text()}; }catch(y){} }
  e.waitUntil(avFor(d.av||d.from).then(function(av){
    return self.registration.showNotification(d.title||'VOLKA Canarias',{body:d.body||'Tienes novedades en VOLKA',tag:d.tag||'volka',renotify:true,icon:av||'icon-192.png',badge:'icon-192.png',data:{go:String(d.go||'').slice(0,100)}});
  }));
});
