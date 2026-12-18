const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const since = Date.now() - 8 * 3600e3;
  const ar = await db.collection('mediaarch').where('ts', '>', since).get();
  for (const a of ar.docs) { const x = a.data(); if (!String(x.p).startsWith('adms') && !String(x.p).startsWith('ainst')) continue;
    console.log('arch', x.p, new Date(x.ts).toISOString(), 'eph=' + !!x.eph, 'img=' + (x.img ? x.img.slice(0, 30) + ' len=' + x.img.length : 'no'), 'vid=' + (x.vid ? String(x.vid).slice(0, 30) : 'no'), 'keys=' + Object.keys(x).join(','));
    const m = await db.doc(x.p).get(); console.log('   msg existe?', m.exists, m.exists ? 'keys=' + Object.keys(m.data()).join(',') + ' vid=' + String(m.data().vid || '').slice(0, 30) + ' img=' + String(m.data().img || '').slice(0, 30) : '');
    const ix = await db.collection('mediaidx').where('p', '==', x.p).get(); ix.docs.forEach((i) => console.log('   idx', JSON.stringify(i.data()).slice(0, 200)));
  }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
