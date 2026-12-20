const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const now = Date.now();
  const toks = await db.collection('pushtokens').get();
  const T = {}; toks.docs.forEach(d => { T[d.id] = d.data(); });
  console.log('tokens:', toks.size);
  const ages = toks.docs.map(d => Math.round((now - (d.data().ts || 0)) / 3600000));
  console.log('edad token (h) min/max:', Math.min(...ages), Math.max(...ages));
  const dm = await db.collection('dmindex').where('ts', '>', now - 120 * 60000).get();
  console.log('dmindex ultimos 120 min:', dm.size);
  for (const d of dm.docs) {
    const x = d.data(); const to = (x.users || []).find(u => u !== x.from);
    const t = T[to];
    console.log('hace', Math.round((now - x.ts) / 60000), 'min; destino', String(to).slice(0, 6), t ? 'token ok, np desactivados: ' + Object.keys(t.np || {}).filter(k => t.np[k] === false).join(',') : 'SIN TOKEN');
  }
  const meta = await db.doc('meta/push').get(); console.log('meta/push hace min:', Math.round((now - (meta.data().last || 0)) / 60000));
})().catch(e => { console.log('error', e.message); process.exit(1); });
