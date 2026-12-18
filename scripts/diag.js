const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const since = Date.now() - 6 * 3600e3;
  const ix = await db.collection('adindex').where('ts', '>', since).get();
  console.log('adindex recientes', ix.size);
  for (const d of ix.docs) {
    const ms = await db.collection('adms/' + d.id + '/m').orderBy('ts', 'desc').limit(8).get();
    for (const m of ms.docs) {
      const x = m.data();
      if (!(x.vid || x.img || x.eph) && x.text) continue;
      const v = typeof x.vid === 'string' ? x.vid : '';
      let ch = '';
      if (/^vc:/.test(v)) { const id = v.slice(3); const c = await db.collection('vchunks').where(admin.firestore.FieldPath.documentId(), '>=', id + '_0').where(admin.firestore.FieldPath.documentId(), '<', id + '_a').get(); ch = ' chunks=' + c.size; }
      console.log(d.id.slice(0, 6), m.id.slice(0, 6), new Date(x.ts).toISOString(), 'keys=' + Object.keys(x).join(','), 'eph=' + !!x.eph, 'vidType=' + (typeof x.vid), 'vidHead=' + v.slice(0, 40), 'len=' + v.length, ch, 'imgLen=' + (x.img ? x.img.length : 0));
    }
  }
  const ar = await db.collection('mediaarch').where('ts', '>', since).get();
  console.log('mediaarch recientes', ar.size);
  ar.docs.forEach((a) => { const x = a.data(); console.log('arch', String(x.p).slice(0, 12), Object.keys(x).join(','), 'vid=' + String(x.vid || '').slice(0, 30), 'img=' + (x.img ? 'y' : 'n')); });
  const mi = await db.collection('mediaidx').where('ts', '>', since).get();
  mi.docs.forEach((a) => { const x = a.data(); if (String(x.p).startsWith('adms')) console.log('idx', String(x.p).slice(0, 14), JSON.stringify({ eph: x.eph, kind: x.kind, th: !!x.th })); });
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
