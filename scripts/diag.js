const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const sn = await db.collection('profiles').get();
  let n = 0, conLat = 0, nomapT = 0, nomapOther = 0, latStr = 0;
  const kev = [];
  sn.docs.forEach(d => { const x = d.data(); n++;
    if (typeof x.lat === 'number' && typeof x.lon === 'number') conLat++; else if (x.lat !== undefined) latStr++;
    if (x.nomap === true) nomapT++; else if (x.nomap !== undefined) nomapOther++;
    if (/^kev/i.test(String(x.name || ''))) kev.push({ lat: typeof x.lat, lon: typeof x.lon, nomap: String(x.nomap), seen: x.seen ? Math.round((Date.now() - x.seen) / 60000) + ' min' : 'sin seen', campos: Object.keys(x).join(',') });
  });
  console.log('perfiles', n, 'con lat/lon numericos', conLat, 'lat otro tipo', latStr, 'nomap true', nomapT, 'nomap otro', nomapOther);
  console.log('Kev:', JSON.stringify(kev));
})().catch(e => { console.log('error', e.message); process.exit(1); });
