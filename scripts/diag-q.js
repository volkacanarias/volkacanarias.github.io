const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.SA)) });
const db = admin.firestore();
(async () => {
  // 1) prueba del servidor de apoyo (solo codigo de estado)
  try {
    const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + process.env.CFK + '/credentials/generate-ice-servers', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.CFT, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 600 }) });
    const j = await r.json().catch(() => ({}));
    console.log('TURN status', r.status, 'servers', JSON.stringify((j.iceServers || []).map((s) => (Array.isArray(s.urls) ? s.urls.length : 1))));
  } catch (e) { console.log('TURN error', e.message); }
  // 2) directos recientes: solo metadatos tecnicos
  const ls = await db.collection('lives').orderBy('ts', 'desc').limit(4).get().catch(async () => db.collection('lives').limit(4).get());
  for (const d of ls.docs) {
    const x = d.data(); const sig = await d.ref.collection('sig').get(); let off = 0, ans = 0, err = 0; const ages = [];
    sig.forEach((s) => { const v = s.data(); if (v.offer) off++; if (v.answer) ans++; if (v.err) err++; if (v.ts) ages.push(Math.round((Date.now() - v.ts) / 1000)); });
    const ice = await d.ref.collection('ice').get();
    console.log('LIVE', d.id.slice(0, 6), 'keys', Object.keys(x).join(','), 'ageMin', x.ts ? Math.round((Date.now() - x.ts) / 60000) : '?', 'end', x.end || x.ended || '', 'sig', sig.size, 'off', off, 'ans', ans, 'err', err, 'ice', ice.size, 'sigAges', ages.slice(0, 8).join('/'));
  }
  for (const d of ls.docs) { const x = d.data(); const v = await d.ref.collection('viewers').get(); const arr = []; v.forEach((q) => { const y = q.data(); arr.push((y.on ? 'on' : 'off') + ':' + Math.round((Date.now() - (y.hb || 0)) / 1000) + 's'); }); const rq = await d.ref.collection('req').get(); const ch = await d.ref.collection('chat').orderBy('ts', 'desc').limit(1).get(); console.log('DET', d.id.slice(0, 6), 'hbAge', Math.round((Date.now() - x.hb) / 1000), 's tsAge', Math.round((Date.now() - x.ts) / 1000), 's viewers', arr.join(','), 'req', rq.size, 'lastChatAge', ch.size ? Math.round((Date.now() - ch.docs[0].data().ts) / 1000) : '-'); }
})().catch((e) => { console.error(e.message); });
