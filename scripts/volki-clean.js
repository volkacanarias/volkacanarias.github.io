const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
(async () => {
  const ix = await db.collection('dmindex').where('users', 'array-contains', 'volki').get();
  for (const d of ix.docs) {
    const ms = await db.collection('dms/' + d.id + '/m').get();
    for (const m of ms.docs) await m.ref.delete();
    await d.ref.delete();
  }
  const w = await db.collection('volki_welcomed').get();
  for (const d of w.docs) await d.ref.delete();
  await db.doc('profiles/volki').delete();
  console.log('Volki borrado. Conversaciones:', ix.size, 'bienvenidas:', w.size);
})().catch((e) => { console.error('error', e.message); process.exit(0); });
