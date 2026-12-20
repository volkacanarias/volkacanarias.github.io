// Borra los reels de Instagram de prueba (instantes k=='ig') y sus me gusta/comentarios. Solo imprime recuentos.
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const sn = await db.collection('instantes').where('k', '==', 'ig').get();
  let l = 0, c = 0;
  for (const d of sn.docs) {
    const a = await db.collection('instlikes').where('inst', '==', d.id).get();
    for (const x of a.docs) { await x.ref.delete(); l++; }
    const b = await db.collection('instcomments').where('inst', '==', d.id).get();
    for (const x of b.docs) { await x.ref.delete(); c++; }
    await d.ref.delete();
  }
  console.log('Reels borrados:', sn.size, '· me gusta:', l, '· comentarios:', c);
})().catch((e) => { console.error('Error', e.code || e.message); process.exit(1); });
