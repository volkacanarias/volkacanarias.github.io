const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  for (const c of ['typing', 'atyping', 'dmtyping', 'adtyping']) {
    const sn = await db.collection(c).get();
    console.log(c, sn.size, sn.docs.slice(0, 6).map((d) => d.id.slice(0, 8) + '..' + d.id.slice(-6) + ':' + JSON.stringify(d.data()) + ' age=' + Math.round((Date.now() - (d.data().ts || 0)) / 1000) + 's').join(' | '));
  }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
