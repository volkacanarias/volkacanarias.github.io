const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');
admin.initializeApp();

// Aviso instantáneo de llamada entrante (también con la app cerrada)
exports.llamada = onDocumentCreated({ document: 'calls/{id}', region: 'europe-west1' }, async (ev) => {
  const x = ev.data && ev.data.data();
  if (!x || x.st !== 'ring' || typeof x.to !== 'string' || typeof x.from !== 'string') return;
  if (!(Number(x.ts) > Date.now() - 60000)) return;
  const db = admin.firestore();
  const b = await db.doc('blocks/' + x.to + '_' + x.from).get();
  if (b.exists) return;
  const t = await db.doc('pushtokens/' + x.to).get();
  if (!t.exists) return;
  const d = t.data() || {};
  if (!d.token || (d.np && d.np.call === false)) return;
  let name;
  if (x.ad) name = String(x.anim || 'Un animal').slice(0, 30);
  else { const p = await db.doc('profiles/' + x.from).get(); name = p.exists ? String((p.data() || {}).name || 'Alguien').slice(0, 24) : 'Alguien'; }
  const video = x.kind === 'video';
  try {
    await admin.messaging().send({
      token: d.token,
      data: { title: (video ? '📹 Videollamada de ' : '📞 Llamada de ') + name, body: 'Toca para contestar', tag: 'call-' + ev.params.id, go: 'call:' + ev.params.id, ...(x.ad ? {} : { av: String(x.from).slice(0, 40) }) },
      webpush: { headers: { Urgency: 'high', TTL: '45' } }
    });
  } catch (e) {
    if (e.code === 'messaging/registration-token-not-registered' || e.code === 'messaging/invalid-registration-token') await t.ref.delete();
    console.log('llamada push', e.code || e.message);
  }
});
