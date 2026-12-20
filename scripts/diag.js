const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const now = Date.now();
  const mail = (require('fs').readFileSync('firestore.rules', 'utf8').match(/token\.email == '([^']+)'/) || [])[1];
  const au = await admin.auth().getUserByEmail(mail);
  const sn = await db.collection('reports').where('ts', '>', now - 6 * 3600e3).get();
  const hs = sn.docs.map(d => d.data()).filter(x => String(x.mid || '').startsWith('help:'));
  console.log('peticiones de ayuda ultimas 6 h:', hs.length);
  hs.forEach(h => console.log('hace', Math.round((now - h.ts) / 60000), 'min; uid', String(h.uid).slice(0, 6), 'es admin:', h.uid === au.uid));
  const meta = await db.doc('meta/push').get(); console.log('meta/push hace min:', Math.round((now - meta.data().last) / 60000));
})().catch(e => { console.log('error', e.message); process.exit(1); });
