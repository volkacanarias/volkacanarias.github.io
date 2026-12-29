// Genera la copia cifrada de las estadisticas para el enlace compartido (estadisticas.html).
// Solo guarda numeros agregados (sin nombres ni mensajes). Lo ejecuta el cartero cada 15 min.
const crypto = require('crypto');
const TZ = 'Atlantic/Canary', D = 86400000, NDAYS = 30;
const MET = ['msg', 'dm', 'ach', 'adm', 'ins', 'ains', 'sto', 'alb', 'fire', 'rep'];
const p2 = (n) => ('0' + n).slice(-2);
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function parts(t) { const o = {}; fmt.formatToParts(new Date(t)).forEach((p) => { o[p.type] = +p.value; }); return o; }
function dayKey(t) { const o = parts(t); return o.year + '-' + p2(o.month) + '-' + p2(o.day); }
function hourOf(t) { return parts(t).hour; }
function day0(t) { const o = parts(t); return t - ((o.hour * 60 + o.minute) * 60 + o.second) * 1000 - (t % 1000); }
function dayKeys(now) { const t0 = day0(now), ks = []; for (let k = NDAYS - 1; k >= 0; k--) ks.push(dayKey(t0 - k * D + 12 * 3600000)); return ks; }

// data: {profiles:[{id,name,joined,seen,island,acct}], events:[{m,t,u}], usage:[{u,key}], pushIds:{}, cache:{days:{}}}
function computeSnap(data, now, goals) {
  const adm = {}; data.profiles.forEach((p) => { if (/^adminvolka$/i.test(p.name || '') || p.bot) adm[p.id] = 1; });
  const PF = data.profiles.filter((p) => !adm[p.id]);
  const isGh = (p) => { const t = p.seen || p.joined; return !!t && now - t > 7 * D; };
  const P = PF.filter((p) => !isGh(p));
  const EV = data.events.filter((e) => !adm[e.u]), US = (data.usage || []).filter((x) => !adm[x.u]);
  const ks = dayKeys(now), cache = (data.cache && data.cache.days) || {}, todayKey = ks[ks.length - 1];
  const out = { m: {}, hrs: [] }; ['new', 'open', 'act'].concat(MET).forEach((k) => { out.m[k] = []; });
  const newDays = {}; PF.forEach((p) => { if (p.joined) { const k = dayKey(p.joined); newDays[k] = (newDays[k] || 0) + 1; } });
  const newCache = {};
  ks.forEach((k) => {
    let c = cache[k];
    if (!(c && c.fin)) {
      const m = {}; MET.forEach((x) => { m[x] = 0; }); const act = {}, open = {}, hrs = []; for (let h = 0; h < 24; h++) hrs.push(0);
      EV.forEach((e) => { if (dayKey(e.t) !== k) return; if (m[e.m] !== undefined) m[e.m]++; if (e.m !== 'rep') { hrs[hourOf(e.t)]++; if (e.u) { act[e.u] = 1; open[e.u] = 1; } } });
      US.forEach((x) => { if (x.key === k && x.u) open[x.u] = 1; });
      if (k === todayKey) PF.forEach((p) => { if (p.seen && dayKey(p.seen) === todayKey) open[p.id] = 1; });
      m.act = Object.keys(act).length; m.open = Object.keys(open).length;
      const dayEnd = day0(new Date(k + 'T12:00:00Z').getTime()) + D; // fin del dia local
      c = { m: m, hrs: hrs, fin: now >= dayEnd + 3600000 };
    }
    newCache[k] = c;
    out.m.new.push(newDays[k] || 0); out.m.open.push(c.m.open); out.m.act.push(c.m.act); MET.forEach((x) => out.m[x].push(c.m[x] || 0)); out.hrs.push(c.hrs);
  });
  const r1 = PF.filter((p) => p.joined && p.joined < now - 2 * D && p.joined > now - 30 * D);
  const isl = {}; P.forEach((p) => { const k = p.island || 'Sin indicar'; isl[k] = (isl[k] || 0) + 1; });
  const gm = {}; ks.forEach((k) => { gm[k] = 0; }); PF.forEach((p) => { if (!isGh(p)) return; const k = dayKey(day0((p.seen || p.joined) + 7 * D + 3600000) + 12 * 3600000); if (k in gm) gm[k]++; });
  out.m.ghost = ks.map((k) => gm[k]);
  const ret = ks.map((k) => { const ds = day0(new Date(k + 'T12:00:00Z').getTime()); const C = PF.filter((p) => p.joined && p.joined >= ds - 6 * D && p.joined < ds + D && p.joined < now - 2 * D); return [C.filter((p) => p.seen > p.joined + D).length, C.length]; });
  const snap = { v: 1, ts: now, days: ks, m: out.m, hrs: out.hrs, ret: ret, total: P.length, ghostN: PF.length - P.length, pf: PF.length, online: P.filter((p) => p.seen > now - 300000).length, isl: isl, goals: goals || {},
    health: { h_notif: data.pushIds ? [P.filter((p) => data.pushIds[p.id]).length, P.length] : null, h_acct: [P.filter((p) => p.acct === 1).length, P.length], h_isl: [P.filter((p) => p.island).length, P.length], h_loc: [P.filter((p) => p.loc === 1).length, P.length], h_ret: [r1.filter((p) => p.seen > p.joined + D).length, r1.length] } };
  return { snap, cache: newCache };
}
function encrypt(snap, keyHex) {
  const key = Buffer.from(keyHex, 'hex'), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(snap), 'utf8')), c.final(), c.getAuthTag()]);
  return { iv: iv.toString('base64'), ct: ct.toString('base64') };
}
module.exports = { computeSnap, encrypt, dayKey, day0, dayKeys, NDAYS };

if (require.main === module) (async () => {
  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = admin.firestore(), now = Date.now();
  // Historial diario de salud (siempre, aunque no se comparta el enlace): como mucho cada 3 h
  try {
    const hd0 = await db.doc('statshare_cfg/hist').get(), h0 = hd0.exists ? (hd0.data() || {}) : {}, days0 = h0.days || {}, tk0 = dayKey(now);
    if (!(days0[tk0] && now - (+h0.upd || 0) < 3 * 3600000)) {
      const pr0 = (await db.collection('profiles').get()).docs.map((d) => { const x = d.data() || {}; return { id: d.id, name: x.name || '', joined: +x.joined || 0, seen: +x.seen || 0, island: x.island || '', loc: (typeof x.lat === 'number' && typeof x.lon === 'number') ? 1 : 0, bot: x.bot === true, acct: x.acct === true ? 1 : (x.acct === false ? 0 : -1) }; });
      const pi0 = {}; (await db.collection('pushtokens').get()).docs.forEach((d) => { pi0[d.id] = 1; });
      const hh0 = computeSnap({ profiles: pr0, events: [], usage: [], pushIds: pi0, cache: {} }, now, {}).snap.health;
      days0[tk0] = { h_notif: hh0.h_notif, h_acct: hh0.h_acct, h_isl: hh0.h_isl, h_loc: hh0.h_loc };
      Object.keys(days0).sort().slice(0, -60).forEach((k) => { delete days0[k]; });
      await db.doc('statshare_cfg/hist').set({ days: days0, upd: now });
      console.log('Historial diario guardado:', tk0);
    }
  } catch (e) { console.log('Historial diario: error', e.message); }
  const cfgRef = db.doc('statshare_cfg/on'), cfg = await cfgRef.get();
  if (!cfg.exists || cfg.data().on !== true || !/^[0-9a-f]{32}$/.test(cfg.data().id || '') || !/^[0-9a-f]{64}$/.test(cfg.data().key || '')) { console.log('Estadisticas compartidas: desactivado.'); return; }
  if (now - (+cfg.data().last || 0) < 30 * 60000) { console.log('Estadisticas: se actualizaron hace menos de 30 min.'); return; }
  if (process.env.FORCE !== '1' && Math.floor(now / 60000) % 15 >= 5) { console.log('Estadisticas: toca en otro momento (cada 15 min).'); return; }
  const c = cfg.data(), cacheDoc = await db.doc('statshare_cfg/cache').get(), cache = cacheDoc.exists ? (cacheDoc.data() || {}) : {};
  const ks = dayKeys(now), cd = cache.days || {}, firstMissing = ks.find((k) => !(cd[k] && cd[k].fin));
  const from = firstMissing ? day0(new Date(firstMissing + 'T12:00:00Z').getTime()) - 3600000 : day0(now);
  const events = [], LIM = 30000;
  async function add(q, mf, uf) { const sn = await q.limit(LIM).get(); sn.docs.forEach((d) => { const x = d.data() || {}, m = mf(d, x); if (!m) return; const t = +x.ts; if (!t) return; events.push({ m, t, u: uf(d, x) }); }); }
  const W = (n) => db.collection(n).where('ts', '>=', from), ud = (d, x) => x.uid || x.from || x.by || '';
  await add(W('messages'), () => 'msg', ud); await add(W('achat'), () => 'ach', ud); await add(W('instantes'), () => 'ins', ud); await add(W('ainst'), () => 'ains', ud); await add(W('stories'), () => 'sto', ud);
  await add(W('fires'), () => 'fire', (d, x) => x.from || ''); await add(W('reports'), () => 'rep', (d, x) => x.by || '');
  await add(db.collectionGroup('m').where('ts', '>=', from), (d) => { const g = d.ref.parent.parent && d.ref.parent.parent.parent && d.ref.parent.parent.parent.id; return g === 'adms' ? 'adm' : (g === 'dms' ? 'dm' : ''); }, (d, x) => x.from || '');
  await add(db.collectionGroup('p').where('ts', '>=', from), () => 'alb', (d) => (d.ref.parent.parent ? d.ref.parent.parent.id : ''));
  const profiles = (await db.collection('profiles').get()).docs.map((d) => { const x = d.data() || {}; return { id: d.id, name: x.name || '', joined: +x.joined || 0, seen: +x.seen || 0, island: x.island || '', loc: (typeof x.lat === 'number' && typeof x.lon === 'number') ? 1 : 0, bot: x.bot === true, acct: x.acct === true ? 1 : (x.acct === false ? 0 : -1) }; });
  const dk0 = (() => { const k = dayKey(from); return k.replace(/-/g, ''); })();
  const usage = (await db.collection('usage').where('day', '>=', dk0).limit(20000).get()).docs.map((d) => { const x = d.data() || {}, s = String(x.day); return { u: x.uid, key: s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) }; });
  const pushIds = {}; (await db.collection('pushtokens').get()).docs.forEach((d) => { pushIds[d.id] = 1; });
  const gd = await db.doc('statshare_cfg/goals').get(), goals = gd.exists ? (gd.data() || {}) : {};
  const r = computeSnap({ profiles, events, usage, pushIds, cache }, now, goals);
  const hd = await db.doc('statshare_cfg/hist').get(), hist = hd.exists ? ((hd.data() || {}).days || {}) : {}, tk = dayKey(now), hh = r.snap.health;
  hist[tk] = { h_notif: hh.h_notif, h_acct: hh.h_acct, h_isl: hh.h_isl, h_loc: hh.h_loc };
  Object.keys(hist).sort().slice(0, -60).forEach((k) => { delete hist[k]; });
  await db.doc('statshare_cfg/hist').set({ days: hist, upd: now });
  r.snap.hist = hist;
  const enc = encrypt(r.snap, c.key);
  await db.doc('statshare/' + c.id).set({ iv: enc.iv, ct: enc.ct, ts: now });
  await db.doc('statshare_cfg/cache').set({ days: r.cache });
  await cfgRef.set({ last: now }, { merge: true });
  console.log('Estadisticas compartidas actualizadas.', events.length, 'eventos,', profiles.length, 'perfiles.');
})().catch((e) => { console.error('Estadisticas: error', e.message); process.exit(0); });
