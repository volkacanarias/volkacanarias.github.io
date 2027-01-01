const { onDocumentCreated, onDocumentWritten, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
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

// ===== Avisos al administrador (denuncias, sugerencias, fotos y vídeos nuevos) =====
let ADMIN_UID = null;
async function adminUid() {
  if (ADMIN_UID) return ADMIN_UID;
  const mail = process.env.ADMIN_EMAIL; if (!mail) return null;
  try { ADMIN_UID = (await admin.auth().getUserByEmail(mail)).uid; } catch (e) { console.log('admin uid', e.code || e.message); }
  return ADMIN_UID;
}
async function avisoAdmin(type, title, body, tag, go, exceptUid) {
  const uid = await adminUid(); if (!uid || (exceptUid && exceptUid === uid)) return;
  const t = await admin.firestore().doc('pushtokens/' + uid).get(); if (!t.exists) return;
  const td = t.data() || {}, tok = td.token; if (!tok || (td.np && td.np[type] === false)) return;
  try { await admin.messaging().send({ token: tok, data: { title, body, tag, go }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } }); }
  catch (e) { console.log('aviso admin', e.code || e.message); }
}
const RG = 'europe-west1';
exports.adminDenuncia = onDocumentCreated({ document: 'reports/{id}', region: RG }, async (ev) => {
  const x = ev.data.data() || {};
  await avisoAdmin('admrep', '🚩 Nueva denuncia', String(x.text || 'Hay una denuncia por revisar').slice(0, 100), 'adm-rep-' + ev.params.id, 'admin:reports', x.by);
});
exports.adminLugar = onDocumentCreated({ document: 'spotedits/{id}', region: RG }, async (ev) => {
  const x = ev.data.data() || {};
  await avisoAdmin('admsug', '✏️ Cambio de lugar sugerido', String(x.sname || 'Un lugar de cruising').slice(0, 80), 'adm-sp-' + ev.params.id, 'admin:spotedits', x.uid);
});
exports.adminFotoProp = onDocumentCreated({ document: 'photoprops/{id}', region: RG }, async (ev) => {
  const x = ev.data.data() || {};
  await avisoAdmin('admsug', '📷 Foto propuesta', 'Hay una foto nueva para revisar', 'adm-ph-' + ev.params.id, 'admin:photoprops', x.uid);
});
exports.adminMedia = onDocumentCreated({ document: 'mediaidx/{id}', region: RG }, async (ev) => {
  const x = ev.data.data() || {};
  if (x.eph) { /* los efímeros también se avisan */ }
  const co = String(x.p || '').split('/')[0];
  const ORI = { dms: 'privado', adms: 'privado +18', chatmedia: 'chat público', achatmedia: 'chat anónimo', instmedia: 'instante', ainst: 'instante +18', stories: 'historia', albums: 'álbum', aalbums: 'álbum +18' };
  const vid = x.kind === 'vid' || x.kind === 'video';
  await avisoAdmin('admmed', (vid ? '🎥 Vídeo nuevo' : '🖼️ Foto nueva') + ' · ' + (ORI[co] || 'app'), 'Toca para revisarlo en el panel', 'adm-md-' + ev.params.id, 'admin:media', x.uid || x.by);
});

// Aviso a todos cuando alguien empieza un directo (solo directos normales, nunca +18)
exports.liveAviso = onDocumentCreated({ document: 'lives/{id}', region: 'europe-west1' }, async (ev) => {
  const x = ev.data && ev.data.data();
  if (!x || typeof x.uid !== 'string') return;
  const adl = x.ad === true;
  if (!(Number(x.hb) > Date.now() - 60000)) return;
  const db = admin.firestore();
  const lr = db.doc('livepush/' + x.uid);
  const l = await lr.get();
  if (l.exists && Number((l.data() || {}).ts) > Date.now() - 2 * 60000) { console.log('liveAviso: limitado (menos de 2 min desde el anterior)'); return; }
  await lr.set({ ts: Date.now() });
  const name = String(x.name || 'Alguien').slice(0, 24);
  const snap = await db.collection('pushtokens').get();
  const cand = snap.docs.filter((d) => d.id !== x.uid && d.data() && d.data().token && !(d.data().np && d.data().np[adl ? 'adlive' : 'live'] === false) && (!adl || (d.data().np && d.data().np._ad === true)));
  console.log('liveAviso', { ad: adl, tokens: snap.size, candidatos: cand.length });
  if (!cand.length) return;
  const refs = cand.map((d) => db.doc('blocks/' + d.id + '_' + x.uid));
  const bl = await db.getAll(...refs);
  const ok = cand.filter((d, i) => !bl[i].exists);
  for (let i = 0; i < ok.length; i += 400) {
    const part = ok.slice(i, i + 400);
    const msgs = part.map((d) => ({ token: d.data().token, data: adl ? { title: '🕶️ Directo +18', body: name + ' está en directo ahora', tag: 'live-' + x.uid, go: 'adlive:' + x.uid } : { title: '🔴 ' + name + ' está en directo', body: 'Toca para verlo ahora', tag: 'live-' + x.uid, go: 'live:' + x.uid, av: String(x.uid).slice(0, 40) }, webpush: { headers: { Urgency: 'high', TTL: '300' } } }));
    try {
      const r = await admin.messaging().sendEach(msgs);
      console.log('liveAviso envio', { ok: r.successCount, fallos: r.failureCount, codigos: r.responses.filter((q) => !q.success).map((q) => q.error && q.error.code).slice(0, 5) });
      await Promise.all(r.responses.map((rs, j) => (!rs.success && rs.error && (rs.error.code === 'messaging/registration-token-not-registered' || rs.error.code === 'messaging/invalid-registration-token')) ? part[j].ref.delete() : null));
    } catch (e) { console.log('live push', e.code || e.message); }
  }
});

// Aviso: se acerca la franja de un "quizás" -> pedir confirmación (sin nombrar la zona en la notificación)
exports.planAviso = onSchedule({ schedule: 'every 5 minutes', region: 'europe-west1', timeZone: 'Atlantic/Canary' }, async () => {
  const db = admin.firestore();
  const now = Date.now();
  const s = await db.collection('spotpres').where('mb', '==', true).get();
  for (const d of s.docs) {
    const p = d.data() || {};
    if (p.kind !== 'plan' || p.cfpush || typeof p.uid !== 'string') continue;
    if (!(Number(p.until) > now) || !(Number(p.at) - now <= 45 * 60000)) continue;
    const t = await db.doc('pushtokens/' + p.uid).get();
    const x = t.exists ? (t.data() || {}) : {};
    await d.ref.update({ cfpush: true }).catch(() => {});
    if (!x.token || (x.np && (x.np._ad === false || x.np.cruisepres === false))) continue;
    try {
      await admin.messaging().send({ token: x.token, data: { title: '🤔 ¿Vas finalmente?', body: 'Tu «quizás» está a punto de empezar. Toca para confirmar.', tag: 'cf-' + d.id, go: 'cf' }, webpush: { headers: { Urgency: 'high', TTL: '1800' } } });
    } catch (e) { console.log('plan push', e.code || e.message); if (e.code === 'messaging/registration-token-not-registered' || e.code === 'messaging/invalid-registration-token') await t.ref.delete().catch(() => {}); }
  }
});

// Datos de registro (solo para el administrador): email, método de acceso, fechas. No se guarda nada.
exports.adminusers = onRequest({ region: 'europe-west1', cors: true }, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const h = String(req.headers.authorization || '');
    if (!h.startsWith('Bearer ')) { res.status(401).json({ error: 'auth' }); return; }
    const dec = await admin.auth().verifyIdToken(h.slice(7));
    const mail = process.env.ADMIN_EMAIL;
    if (!mail || dec.email !== mail || (dec.firebase && dec.firebase.sign_in_provider === 'anonymous')) { res.status(403).json({ error: 'no' }); return; }
    const out = {}; let tok;
    do {
      const r = await admin.auth().listUsers(1000, tok);
      r.users.forEach((u) => { out[u.uid] = { e: u.email || '', n: u.displayName || '', p: (u.providerData || []).map((x) => x.providerId), c: Date.parse(u.metadata.creationTime) || 0, l: Date.parse(u.metadata.lastSignInTime) || 0, v: !!u.emailVerified, d: !!u.disabled }; });
      tok = r.pageToken;
    } while (tok);
    res.json({ users: out });
  } catch (e) { res.status(401).json({ error: 'auth' }); }
});


// Al entrar con una cuenta existente desde un móvil con sesión anónima: traspasa/une el perfil anónimo con el de la cuenta
exports.adoptprofile = onRequest({ region: 'europe-west1', cors: true, timeoutSeconds: 180, memory: '512MiB' }, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') { res.status(405).json({ error: 'metodo' }); return; }
    const h = String(req.headers.authorization || '');
    const oldTok = String((req.body && req.body.old) || '');
    if (!h.startsWith('Bearer ') || !oldTok) { res.status(400).json({ error: 'faltan datos' }); return; }
    const nu = await admin.auth().verifyIdToken(h.slice(7));
    const ou = await admin.auth().verifyIdToken(oldTok);
    const anon = (t) => t.firebase && t.firebase.sign_in_provider === 'anonymous';
    if (anon(nu) || !anon(ou) || nu.uid === ou.uid) { res.status(403).json({ error: 'no' }); return; }
    const db = admin.firestore();
    const o = await db.doc('profiles/' + ou.uid).get();
    if (!o.exists) { res.json({ ok: true, act: 'none' }); return; }
    const n = await db.doc('profiles/' + nu.uid).get();
    const { mergeProfiles } = require('./merge.js');
    const st = await mergeProfiles(db, nu.uid, ou.uid, { takeOld: !n.exists });
    console.log('adoptprofile', n.exists ? 'unido' : 'traspasado', JSON.stringify(st));
    res.json({ ok: true, act: n.exists ? 'merged' : 'moved' });
  } catch (e) { console.error('adoptprofile', e && e.message); res.status(500).json({ error: 'fallo' }); }
});

// Servidor de reparto de vídeo (Cloudflare Realtime SFU) para los directos: quien emite sube el vídeo una vez y Cloudflare lo reparte
exports.sfu = onRequest({ region: 'europe-west1', cors: true }, async (req, res) => {
  try {
    const h = String(req.headers.authorization || '');
    if (!h.startsWith('Bearer ')) { res.status(401).json({ error: 'auth' }); return; }
    const dec = await admin.auth().verifyIdToken(h.slice(7));
    const id = process.env.CF_SFU_APP_ID, sec = process.env.CF_SFU_APP_SECRET;
    if (!id || !sec) { res.status(503).json({ error: 'sin configurar' }); return; }
    const b = (req.body && typeof req.body === 'object') ? req.body : {};
    const op = String(b.op || '');
    const base = 'https://rtc.live.cloudflare.com/v1/apps/' + id;
    const hd = { Authorization: 'Bearer ' + sec, 'Content-Type': 'application/json' };
    const okId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(v);
    const okTracks = (t, remote) => Array.isArray(t) && t.length >= 1 && t.length <= 4 && t.every((x) => x && typeof x.trackName === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x.trackName)
      && (remote ? (x.location === 'remote' && okId(x.sessionId)) : (x.location === 'local' && typeof x.mid === 'string' && /^[A-Za-z0-9]{1,8}$/.test(x.mid))));
    const okSdp = (s) => typeof s === 'string' && s.length > 20 && s.length < 30000;
    let r;
    if (op === 'session') {
      const ref = admin.firestore().doc('sfuuse/' + dec.uid + '_' + new Date().toISOString().slice(0, 10));
      const over = await admin.firestore().runTransaction(async (t) => { const s = await t.get(ref); const n = s.exists ? (s.data().n || 0) : 0; if (n >= 300) return true; t.set(ref, { n: n + 1, ts: Date.now() }); return false; });
      if (over) { res.status(429).json({ error: 'limite' }); return; }
      r = await fetch(base + '/sessions/new', { method: 'POST', headers: hd });
    } else if (op === 'push') {
      if (!okId(b.sessionId) || !okSdp(b.sdp) || !okTracks(b.tracks, false)) { res.status(400).json({ error: 'datos' }); return; }
      r = await fetch(base + '/sessions/' + b.sessionId + '/tracks/new', { method: 'POST', headers: hd, body: JSON.stringify({ sessionDescription: { type: 'offer', sdp: b.sdp }, tracks: b.tracks.map((x) => ({ location: 'local', mid: x.mid, trackName: x.trackName })) }) });
    } else if (op === 'pull') {
      if (!okId(b.sessionId) || !okTracks(b.tracks, true)) { res.status(400).json({ error: 'datos' }); return; }
      r = await fetch(base + '/sessions/' + b.sessionId + '/tracks/new', { method: 'POST', headers: hd, body: JSON.stringify({ tracks: b.tracks.map((x) => ({ location: 'remote', sessionId: x.sessionId, trackName: x.trackName })) }) });
    } else if (op === 'renegotiate') {
      if (!okId(b.sessionId) || !okSdp(b.sdp)) { res.status(400).json({ error: 'datos' }); return; }
      r = await fetch(base + '/sessions/' + b.sessionId + '/renegotiate', { method: 'PUT', headers: hd, body: JSON.stringify({ sessionDescription: { type: 'answer', sdp: b.sdp } }) });
    } else { res.status(400).json({ error: 'op' }); return; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { res.status(502).json({ error: 'proveedor', code: r.status }); return; }
    res.json(j);
  } catch (e) { res.status(401).json({ error: 'auth' }); }
});
