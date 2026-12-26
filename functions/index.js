const { onDocumentCreated, onDocumentWritten, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { onRequest } = require('firebase-functions/v2/https');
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

// Credenciales temporales del servidor de apoyo (TURN) de Cloudflare
exports.turn = onRequest({ region: 'europe-west1', cors: true }, async (req, res) => {
  try {
    const h = String(req.headers.authorization || '');
    if (!h.startsWith('Bearer ')) { res.status(401).json({ error: 'auth' }); return; }
    const dec = await admin.auth().verifyIdToken(h.slice(7));
    // límite por persona y día (protege la cuota del servidor de apoyo)
    const dayKey = dec.uid + '_' + new Date().toISOString().slice(0, 10);
    const ref = admin.firestore().doc('turnuse/' + dayKey);
    const over = await admin.firestore().runTransaction(async (t) => {
      const s = await t.get(ref); const n = s.exists ? (s.data().n || 0) : 0;
      if (n >= 40) return true; t.set(ref, { n: n + 1, ts: Date.now() }); return false;
    });
    if (over) { res.status(429).json({ error: 'limite' }); return; }
    const id = process.env.CF_TURN_KEY_ID, tok = process.env.CF_TURN_TOKEN;
    if (!id || !tok) { res.status(503).json({ error: 'sin configurar' }); return; }
    const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + id + '/credentials/generate-ice-servers', {
      method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 7200 })
    });
    if (!r.ok) { res.status(502).json({ error: 'proveedor' }); return; }
    const j = await r.json();
    const ice = Array.isArray(j.iceServers) ? j.iceServers : (j.iceServers ? [j.iceServers] : []);
    res.json({ iceServers: ice });
  } catch (e) { res.status(401).json({ error: 'auth' }); }
});

// Avisos de mensajes privados al instante (el cartero cada 5 min queda de respaldo)
async function instantDm(ev, ad) {
  const a = ev.data && ev.data.after && ev.data.after.data();
  if (!a || typeof a.from !== 'string' || !Array.isArray(a.users)) return;
  if (a.pushed && a.pushed === a.ts) return;
  if (!(Number(a.ts) > Date.now() - 120000)) return;
  const b = ev.data.before && ev.data.before.data();
  if (b && b.ts === a.ts && b.from === a.from) return;
  const to = a.users.find((u) => u !== a.from);
  if (!to) return;
  const db = admin.firestore();
  const bl = await db.doc('blocks/' + to + '_' + a.from).get();
  if (bl.exists) return;
  const t = await db.doc('pushtokens/' + to).get();
  if (!t.exists) return;
  const d = t.data() || {};
  if (!d.token) return;
  const np = d.np || {};
  if (ad ? np.addm === false : np.dm === false) return;
  let data;
  if (ad) data = { title: '🕶️ Privado +18', body: 'Te han escrito en anónimo', tag: 'adm-' + ev.params.pair + '-' + String(a.ts), go: 'ad:dm' };
  else {
    const p = await db.doc('profiles/' + a.from).get();
    const name = p.exists ? String((p.data() || {}).name || 'Alguien').slice(0, 24) : 'Alguien';
    data = { title: '💬 ' + name, body: 'Te ha escrito en privado', tag: 'dm-' + a.from, av: String(a.from).slice(0, 40), go: 'dm:' + a.from };
  }
  try {
    await admin.messaging().send({ token: d.token, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
    await ev.data.after.ref.update({ pushed: a.ts });
  } catch (e) {
    if (e.code === 'messaging/registration-token-not-registered' || e.code === 'messaging/invalid-registration-token') await t.ref.delete();
    console.log('dm push', e.code || e.message);
  }
}
exports.dmInstant = onDocumentWritten({ document: 'dmindex/{pair}', region: 'europe-west1' }, (ev) => instantDm(ev, false));
exports.adInstant = onDocumentWritten({ document: 'adindex/{pair}', region: 'europe-west1' }, (ev) => instantDm(ev, true));

// Historial de llamadas para el panel (solo datos, nunca el contenido)
exports.llamadaLog = onDocumentUpdated({ document: 'calls/{id}', region: 'europe-west1' }, async (ev) => {
  const b = ev.data.before.data(), a = ev.data.after.data();
  if (!a || !b || b.st === a.st) return;
  const ref = admin.firestore().doc('calllog/' + ev.params.id);
  const base = { from: a.from, to: a.to, kind: a.kind, ad: !!a.ad, ts: a.ts };
  if (a.st === 'accepted') { await ref.set({ ...base, st: 'accepted', acc: Date.now() }, { merge: true }); return; }
  if (['ended', 'missed', 'declined'].includes(a.st)) {
    const s = await ref.get(); const acc = s.exists ? s.data().acc : null; const end = Date.now();
    await ref.set({ ...base, st: a.st, end, dur: acc ? Math.round((end - acc) / 1000) : 0 }, { merge: true });
  }
});
