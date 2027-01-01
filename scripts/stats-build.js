// VOLKA Stats: calcula TODO lo que enseña la app de estadisticas y lo guarda en pocos documentos
// (statsapp/live, statsapp/state, statsapp/tasks). La app solo lee esos documentos (casi sin coste).
// Solo numeros agregados: sin nombres, mensajes ni ubicaciones. Lo lanza el cartero cada 5 min;
// el calculo completo se hace como mucho cada 55 min (o con FORCE=1). Los avisos de tareas se miran cada vez.
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
const TZ = 'Atlantic/Canary', D = 86400000, H = 3600000, NDAYS = 30;
const MET = ['msg', 'dm', 'ach', 'adm', 'ins', 'ains', 'sto', 'alb', 'fire', 'rep'];
const p2 = (n) => ('0' + n).slice(-2);
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function parts(t) { const o = {}; fmt.formatToParts(new Date(t)).forEach((p) => { o[p.type] = +p.value; }); return o; }
function dayKey(t) { const o = parts(t); return o.year + '-' + p2(o.month) + '-' + p2(o.day); }
function hourOf(t) { return parts(t).hour; }
function day0(t) { const o = parts(t); return t - ((o.hour * 60 + o.minute) * 60 + o.second) * 1000 - (t % 1000); }
function dowOf(t) { return new Date(dayKey(t) + 'T12:00:00Z').getUTCDay(); } // 0=domingo
function dayKeys(now) { const t0 = day0(now), ks = []; for (let k = NDAYS - 1; k >= 0; k--) ks.push(dayKey(t0 - k * D + 12 * H)); return ks; }
const pct = (a, b) => (b ? Math.round(a / b * 100) : null);
const DN = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

async function pushAdmin(title, body, tag) {
  const cfg = await db.doc('statsapp/cfg').get(); const uid = cfg.exists && cfg.data().adminUid;
  if (!uid) return false;
  const t = await db.doc('pushtokens/' + uid).get(); if (!t.exists || !t.data().token) return false;
  try { await admin.messaging().send({ token: t.data().token, data: { title: String(title).slice(0, 80), body: String(body).slice(0, 200), tag: tag || 'stats', go: 'stats' }, webpush: { headers: { Urgency: 'high', TTL: '43200' } } }); return true; }
  catch (e) { console.log('Aviso de tareas: error', e.code); return false; }
}

// Avisos de tareas (barato: un solo documento)
async function taskPushes(now) {
  const ref = db.doc('statsapp/tasks'), sn = await ref.get(); if (!sn.exists) return;
  const items = (sn.data() || {}).items || {}; let ch = false;
  for (const id of Object.keys(items)) {
    const x = items[id];
    if (x.done || x.pushed || !x.at || x.at > now || x.at < now - 6 * H) continue;
    const ok = await pushAdmin('⏰ ' + x.t, x.d || 'Toca en VOLKA Stats para verlo.', 'task-' + id);
    x.pushed = true; ch = true; console.log('Aviso de tarea', id, ok ? 'enviado' : 'sin movil');
  }
  if (ch) await ref.set({ items }, { merge: true });
}

// Aviso automatico y personal a quien esta a punto de desaparecer de las listas (7 dias sin entrar). Una sola vez por persona.
async function winback(now, list) {
  if (hourOf(now) < 17 || !list.length) return 0;
  const ref = db.doc('statsapp/winback'), sn = await ref.get(), sent = sn.exists ? (sn.data() || {}) : {}; let n = 0;
  for (const p of list) {
    if (sent[p.id] || n >= 30) continue;
    const t = await db.doc('pushtokens/' + p.id).get(); if (!t.exists || !t.data().token || (t.data().np || {}).remind === false) continue;
    const nm = String(p.name || '').replace(/[^\p{L}\p{N} ._-]+/gu, '').slice(0, 20);
    try {
      await admin.messaging().send({ token: t.data().token, data: { title: (nm ? nm + ', t' : 'T') + 'e echamos de menos 💛', body: 'Llevas una semana sin entrar. Si no pasas hoy, tu perfil dejará de salir en las listas hasta que vuelvas. ¡Entra y vuelve a aparecer!', tag: 'winback', go: '' }, webpush: { headers: { Urgency: 'high', TTL: '28800' } } });
      sent[p.id] = now; n++;
    } catch (e) { console.log('Winback: error', e.code); sent[p.id] = now; }
  }
  if (n) await ref.set(sent, { merge: true });
  console.log('Winback enviados:', n); return n;
}

async function build(now) {
  const t0 = day0(now), todayKey = dayKey(now), ks = dayKeys(now);
  const stRef = db.doc('statsapp/state'), stSn = await stRef.get(), state = stSn.exists ? (stSn.data() || {}) : {}, days = state.days || {};
  // perfiles
  const pr = (await db.collection('profiles').get()).docs.map((d) => { const x = d.data() || {}; return { id: d.id, name: x.name || '', joined: +x.joined || 0, seen: +x.seen || 0, island: x.island || '', gender: x.gender || '', age: +x.age || 0, loc: (typeof x.lat === 'number' && typeof x.lon === 'number') ? 1 : 0, bot: x.bot === true, src: typeof x.src === 'string' ? x.src : '' }; });
  const adm = {}; pr.forEach((p) => { if (/^adminvolka$/i.test(p.name) || p.bot) adm[p.id] = 1; });
  const PF = pr.filter((p) => !adm[p.id]);
  const isGh = (p) => { const t = p.seen || p.joined; return !!t && now - t > 7 * D; };
  const P = PF.filter((p) => !isGh(p)), N = P.length || 1;
  const pushIds = {}; (await db.collection('pushtokens').get()).docs.forEach((d) => { pushIds[d.id] = 1; });
  // eventos de los dias sin cerrar
  const nonFinal = ks.filter((k) => !(days[k] && days[k].fin));
  const from = nonFinal.length ? day0(new Date(nonFinal[0] + 'T12:00:00Z').getTime()) - H : t0;
  const events = [], LIM = 30000;
  async function add(q, mf, uf) { const sn = await q.limit(LIM).get(); sn.docs.forEach((d) => { const x = d.data() || {}, m = mf(d, x); if (!m) return; const t = +x.ts; if (!t) return; events.push({ m, t, u: uf(d, x) }); }); }
  const W = (n) => db.collection(n).where('ts', '>=', from), ud = (d, x) => x.uid || x.from || x.by || '';
  await add(W('messages'), () => 'msg', ud); await add(W('achat'), () => 'ach', ud); await add(W('instantes'), () => 'ins', ud); await add(W('ainst'), () => 'ains', ud); await add(W('stories'), () => 'sto', ud);
  await add(W('fires'), () => 'fire', (d, x) => x.from || ''); await add(W('reports'), () => 'rep', (d, x) => x.by || '');
  await add(db.collectionGroup('m').where('ts', '>=', from), (d) => { const g = d.ref.parent.parent && d.ref.parent.parent.parent && d.ref.parent.parent.parent.id; return g === 'adms' ? 'adm' : (g === 'dms' ? 'dm' : ''); }, (d, x) => x.from || '');
  await add(db.collectionGroup('p').where('ts', '>=', from), () => 'alb', (d) => (d.ref.parent.parent ? d.ref.parent.parent.id : ''));
  const dk0 = dayKey(from).replace(/-/g, '');
  const usage = (await db.collection('usage').where('day', '>=', dk0).limit(20000).get()).docs.map((d) => { const x = d.data() || {}, s = String(x.day); return { u: x.uid, key: s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) }; });
  nonFinal.forEach((k) => {
    const m = {}; MET.forEach((x) => { m[x] = 0; }); const act = {}, open = {}, hrs = []; for (let h = 0; h < 24; h++) hrs.push(0);
    events.forEach((e) => { if (adm[e.u] || dayKey(e.t) !== k) return; m[e.m]++; if (e.m !== 'rep') { hrs[hourOf(e.t)]++; if (e.u) { act[e.u] = 1; open[e.u] = 1; } } });
    usage.forEach((x) => { if (x.key === k && x.u && !adm[x.u]) open[x.u] = 1; });
    if (k === todayKey) PF.forEach((p) => { if (p.seen && dayKey(p.seen) === todayKey) open[p.id] = 1; });
    const dayEnd = day0(new Date(k + 'T12:00:00Z').getTime()) + D;
    days[k] = { m, hrs, a: Object.keys(act), o: Object.keys(open), fin: now >= dayEnd + H };
  });
  Object.keys(days).sort().slice(0, -(NDAYS + 5)).forEach((k) => { delete days[k]; });
  await stRef.set({ days, ts: now });

  // series
  const newDays = {}; PF.forEach((p) => { if (p.joined) { const k = dayKey(p.joined); newDays[k] = (newDays[k] || 0) + 1; } });
  const S = { days: ks, new: ks.map((k) => newDays[k] || 0), open: ks.map((k) => (days[k] ? days[k].o.length : 0)), act: ks.map((k) => (days[k] ? days[k].a.length : 0)) };
  MET.forEach((x) => { S[x] = ks.map((k) => (days[k] ? days[k].m[x] : 0)); });
  { const gm = {}; ks.forEach((k) => { gm[k] = 0; }); PF.forEach((p) => { if (!isGh(p)) return; const k = dayKey(day0((p.seen || p.joined) + 7 * D + 3600000) + 12 * H); if (k in gm) gm[k]++; }); S.ghost = ks.map((k) => gm[k]); }
  const last = (arr, n) => arr.slice(-n), sum = (a) => a.reduce((x, y) => x + y, 0);
  // horas y dias de la semana (ultimos 14 dias)
  const k14 = ks.slice(-14), hrs14 = []; for (let h = 0; h < 24; h++) hrs14.push(0);
  const dowSum = [0, 0, 0, 0, 0, 0, 0], dowN = [0, 0, 0, 0, 0, 0, 0];
  k14.forEach((k) => { if (!days[k]) return; days[k].hrs.forEach((v, h) => { hrs14[h] += v; }); const w = new Date(k + 'T12:00:00Z').getUTCDay(); dowSum[w] += sum(days[k].hrs); dowN[w]++; });
  const hrsAvg = hrs14.map((v) => Math.round(v / 14 * 10) / 10), peakH = hrsAvg.indexOf(Math.max.apply(null, hrsAvg));
  const dowAvg = dowSum.map((v, i) => (dowN[i] ? Math.round(v / dowN[i]) : 0));
  const hrsDow = [0, 1, 2, 3, 4, 5, 6].map(() => { const r = []; for (let h = 0; h < 24; h++) r.push(0); return r; }), hrsDowN = [0, 0, 0, 0, 0, 0, 0];
  ks.forEach((k) => { if (k === todayKey || !days[k]) return; const w = new Date(k + 'T12:00:00Z').getUTCDay(); hrsDowN[w]++; days[k].hrs.forEach((v, h) => { hrsDow[w][h] += v; }); });
  const hrsDowA = hrsDow.map((r, w) => r.map((v) => (hrsDowN[w] ? Math.round(v / hrsDowN[w] * 10) / 10 : 0)));
  const hrsToday = days[todayKey] ? days[todayKey].hrs : hrsAvg.map(() => 0);
  // usuarios
  const openToday = new Set(days[todayKey] ? days[todayKey].o : []);
  const open7 = new Set(); ks.slice(-7).forEach((k) => { (days[k] ? days[k].o : []).forEach((u) => open7.add(u)); });
  const partSet = new Set(); ks.forEach((k) => { (days[k] ? days[k].a : []).forEach((u) => partSet.add(u)); });
  const isP = {}; P.forEach((p) => { isP[p.id] = 1; });
  const act1 = [...openToday].filter((u) => isP[u]).length, act7 = [...open7].filter((u) => isP[u]).length;
  const new7 = sum(last(S.new, 7)), newPrev7 = sum(S.new.slice(-14, -7));
  const online5 = P.filter((p) => p.seen > now - 300000).length;
  // retencion
  const retOf = (list, mult, minAge, maxAge) => { const c = list.filter((p) => p.joined && p.joined < now - minAge * D && p.joined > now - maxAge * D); return [c.filter((p) => p.seen > p.joined + mult * D).length, c.length]; };
  const d1 = retOf(PF, 1, 2, 30), d7 = retOf(PF, 7, 9, 37);
  const ghTonight = PF.filter((p) => { const t = p.seen || p.joined; return t && !isGh(p) && t + 7 * D <= t0 + D; });
  const ghPush = ghTonight.filter((p) => pushIds[p.id]).length;
  const wbSent = await winback(now, ghTonight.filter((p) => pushIds[p.id]));
  const withLoc = P.filter((p) => p.loc).length, withPush = P.filter((p) => pushIds[p.id]).length;
  // embudo
  const funnel = [
    { k: 'reg', t: 'Se registran', n: PF.length, of: PF.length },
    { k: 'loc', t: 'Dan su ubicación', n: PF.filter((p) => p.loc).length, of: PF.length },
    { k: 'push', t: 'Activan los avisos', n: PF.filter((p) => pushIds[p.id]).length, of: PF.length },
    { k: 'part', t: 'Hacen algo (mensaje, historia…)', n: PF.filter((p) => partSet.has(p.id)).length, of: PF.length },
    { k: 'd1', t: 'Vuelven al día siguiente', n: d1[0], of: d1[1] },
    { k: 'd7', t: 'Siguen pasada una semana', n: d7[0], of: d7[1] }];
  // segmentos
  function seg(keyf, labels) {
    const m = {}; PF.forEach((p) => { const k = keyf(p); if (!k) return; (m[k] = m[k] || []).push(p); });
    return Object.keys(m).map((k) => ({ k: (labels && labels[k]) || k, n: m[k].length, act7: m[k].filter((p) => p.seen > now - 7 * D).length, d7: retOf(m[k], 7, 9, 37) })).sort((a, b) => b.n - a.n);
  }
  const bucket = (a) => (!a ? '' : a < 25 ? '18-24' : a < 35 ? '25-34' : a < 45 ? '35-44' : '45+');
  const segs = { isl: seg((p) => p.island || 'Sin indicar'), gen: seg((p) => p.gender || 'Sin indicar'), age: seg((p) => bucket(p.age) || 'Sin indicar') };
  // fuentes
  const dkS = dayKey(now - 30 * D).replace(/-/g, '');
  const vis = (await db.collection('srcvisits').where('day', '>=', dkS).get()).docs.map((d) => d.data() || {});
  const sm = {}; const sget = (s) => (sm[s] = sm[s] || { s, visits: 0, devs: {}, byDay: {}, regs: 0, list: [] });
  vis.forEach((v) => { if (typeof v.s !== 'string') return; const o = sget(v.s); o.visits++; o.devs[v.uid] = 1; const k = String(v.day).slice(0, 4) + '-' + String(v.day).slice(4, 6) + '-' + String(v.day).slice(6, 8); o.byDay[k] = (o.byDay[k] || 0) + 1; });
  PF.forEach((p) => { if (p.src) { const o = sget(p.src); o.regs++; o.list.push(p); } });
  const sources = Object.keys(sm).map((s) => { const o = sm[s], e1 = o.list.filter((p) => p.joined && p.joined < now - 2 * D), e7 = o.list.filter((p) => p.joined && p.joined < now - 9 * D); return { s, visits: o.visits, devices: Object.keys(o.devs).length, regs: o.regs, d1: [e1.filter((p) => p.seen > p.joined + D).length, e1.length], d7: [e7.filter((p) => p.seen > p.joined + 7 * D).length, e7.length], act7: o.list.filter((p) => p.seen > now - 7 * D).length, ser: ks.slice(-14).map((k) => o.byDay[k] || 0) }; }).sort((a, b) => (b.regs + b.devices) - (a.regs + a.devices));
  const pend = PF.filter((p) => !p.src && p.joined > now - 30 * D).length;
  // consejos
  const ins = []; const hh = (h) => p2(h) + ':00';
  if (!sources.length) ins.push({ id: 'nosrc', lvl: 'tip', ic: '🔗', t: 'Crea tu primer enlace de seguimiento', w: 'Todavía no sabes de dónde llega la gente. Un enlace por story o post te lo dirá.', do: 'Ve a Fuentes y crea un enlace, por ejemplo para tu próxima story de Instagram.' });
  else { const best = sources.filter((x) => x.regs > 0)[0]; if (best) ins.push({ id: 'bestsrc', lvl: 'good', ic: '🏆', t: 'Tu mejor fuente: ' + best.s, w: best.devices + ' personas entraron y ' + best.regs + ' se registraron. ' + (best.d7[1] >= 3 ? 'Pasada una semana siguen ' + pct(best.d7[0], best.d7[1]) + '%.' : ''), do: 'Repite lo que hiciste ahí (mismo tipo de publicación y hora).' }); }
  ins.push({ id: 'peak', lvl: 'tip', ic: '🕐', t: 'Tu hora fuerte: ' + hh(peakH), w: 'Es cuando más gente hace cosas en la app (media de 14 días).', do: 'Publica o manda avisos una hora antes, sobre las ' + hh((peakH + 23) % 24) + '.' });
  const bd = dowAvg.indexOf(Math.max.apply(null, dowAvg)); if (dowAvg[bd]) ins.push({ id: 'bestday', lvl: 'tip', ic: '📅', t: 'El mejor día suele ser el ' + DN[bd], w: 'Es el día con más actividad de media.', do: 'Reserva para ese día lo más importante (plan, directo, publicación).' });
  if (d1[1] >= 8) { const r = pct(d1[0], d1[1]); ins.push({ id: 'ret1', lvl: r >= 50 ? 'good' : 'warn', ic: '🔁', t: r >= 50 ? 'La gente nueva vuelve al día siguiente (' + r + '%)' : 'Solo ' + r + '% de los nuevos vuelve al día siguiente', w: r >= 50 ? 'Buen dato: la primera impresión funciona.' : 'Si no vuelven al día siguiente, rara vez vuelven.', do: r >= 50 ? 'Mantén el saludo de bienvenida y los avisos.' : 'Saluda a los nuevos y asegúrate de que activan los avisos.' }); }
  if (d7[1] >= 8) { const r = pct(d7[0], d7[1]); ins.push({ id: 'ret7', lvl: r >= 30 ? 'good' : 'warn', ic: '📆', t: r + '% siguen por aquí pasada una semana', w: d7[0] + ' de ' + d7[1] + ' usuarios que se apuntaron hace entre 9 y 37 días.', do: r >= 30 ? 'Vas bien. Para subir más, dales motivos para volver (planes, directos).' : 'Lanza un plan o directo a mitad de semana para que vuelvan.' }); }
  const lp = pct(withLoc, N); if (lp !== null && lp < 70) ins.push({ id: 'loc', lvl: 'warn', ic: '📍', t: 'Solo ' + lp + '% ha dado su ubicación', w: 'Sin ubicación no ven quién tienen cerca ni salen en el mapa.', do: 'Explica en una story para qué sirve y que es aproximada (~1 km).' });
  const pp = pct(withPush, N); if (pp !== null && pp < 50) ins.push({ id: 'push', lvl: 'warn', ic: '🔔', t: 'Solo ' + pp + '% tiene los avisos activados', w: 'Sin avisos no puedes recuperar a quien se va.', do: 'Pídelo en una story o en un mensaje de bienvenida.' });
  if (ghTonight.length) ins.push({ id: 'ghost', lvl: 'warn', ic: '👻', t: ghTonight.length + ' perfiles se hacen fantasma esta noche', w: ghPush + ' de ellos tienen avisos activados.', do: ghPush ? 'Ya se les envía solo un aviso personal («te echamos de menos») a partir de las 17:00. No tienes que hacer nada.' : 'No tienen avisos: solo podrías llegar por una story o mensaje.' });
  if (newPrev7 >= 3) { const df = new7 - newPrev7, r = Math.round(df / newPrev7 * 100); ins.push({ id: 'growth', lvl: df >= 0 ? 'good' : 'warn', ic: df >= 0 ? '📈' : '📉', t: df >= 0 ? 'Esta semana entran ' + new7 + ' nuevos (+' + r + '%)' : 'Esta semana entran ' + new7 + ' nuevos (' + r + '%)', w: 'Semana anterior: ' + newPrev7 + '.', do: df >= 0 ? 'Mira en Fuentes qué lo ha provocado y repítelo.' : 'Publica una story con enlace de seguimiento para recuperar ritmo.' }); }
  const wi = segs.isl.filter((x) => x.d7[1] >= 6 && x.k !== 'Sin indicar').map((x) => ({ k: x.k, r: pct(x.d7[0], x.d7[1]) })).sort((a, b) => a.r - b.r)[0];
  if (wi && wi.r < 30) ins.push({ id: 'isl', lvl: 'tip', ic: '🏝️', t: 'En ' + wi.k + ' se quedan menos (' + wi.r + '%)', w: 'Es la isla con peor retención a la semana entre las que tienen datos suficientes.', do: 'Crea un plan o menciona esa isla en tu próxima publicación.' });
  const rank = { warn: 0, tip: 1, good: 2 }; ins.sort((a, b) => rank[a.lvl] - rank[b.lvl]);
  // tareas automaticas de hoy
  const tRef = db.doc('statsapp/tasks'), tSn = await tRef.get(), items = tSn.exists ? ((tSn.data() || {}).items || {}) : {};
  const mk = (id, t, d, at) => { if (!items[id]) items[id] = { t, d, at, src: 'auto' }; };
  const atH = (h, m) => t0 + h * H + (m || 0) * 60000;
  const ph = (peakH + 23) % 24; let postAt = atH(ph); if (postAt < now - H) postAt += D;
  mk(dayKey(postAt) + '-post', 'Publica una story a las ' + hh(ph), 'Es una hora antes de tu hora fuerte. Usa un enlace de seguimiento (?s=ig-story-' + dayKey(postAt).slice(8) + dayKey(postAt).slice(5, 7) + ').', postAt);
  if (d1[1] >= 8 && pct(d1[0], d1[1]) < 40) mk(todayKey + '-greet', 'Saluda a los nuevos de ayer', 'Pocos nuevos vuelven al día siguiente. Un saludo personal ayuda.', atH(12));
  if (parts(now).hour >= 0 && dowOf(now) === 1) mk(todayKey + '-links', 'Crea los enlaces de seguimiento de la semana', 'Uno por red o publicación, para saber qué funciona.', atH(10));
  Object.keys(items).sort().slice(0, -60).forEach((k) => { delete items[k]; });
  await tRef.set({ items }, { merge: true });
  // retos semanales
  const wk0 = t0 - ((dowOf(now) + 6) % 7) * D, wkEnd = wk0 + 7 * D, ksW = ks.filter((k) => day0(new Date(k + 'T12:00:00Z').getTime()) >= wk0);
  const prev7 = S.open.slice(-14, -7).reduce((a, b) => a + b, 0) / 7;
  const retos = [
    { id: 'act', ic: '🔥', t: 'Activos cada día esta semana', now: Math.round(sum(ksW.map((k) => (days[k] ? days[k].o.length : 0))) / Math.max(1, ksW.length)), target: Math.max(10, Math.ceil(prev7 * 1.1)), u: 'de media por día' },
    { id: 'new', ic: '🌱', t: 'Nuevos usuarios esta semana', now: sum(ksW.map((k) => newDays[k] || 0)), target: Math.max(5, Math.ceil(newPrev7 * 1.15)), u: 'registros' },
    { id: 'src', ic: '🔗', t: 'Registros que llegan por enlaces de seguimiento', now: PF.filter((p) => p.src && p.joined >= wk0).length, target: 5, u: 'registros' }
  ].map((r) => Object.assign(r, { ends: wkEnd }));

  const live = {
    v: 1, ts: now, today: todayKey,
    tot: { users: P.length, all: PF.length, ghosts: PF.length - P.length, online5, act1, act7, new1: S.new[S.new.length - 1], new7, newPrev7, withLoc, withPush, ghTonight: ghTonight.length, ghPush, pend },
    S, hrsAvg, hrsToday, peakH, dowAvg, hrsDow: hrsDowA, hrsDowN, ret: { d1, d7 }, funnel, segs, sources, ins, retos
  };
  await db.doc('statsapp/live').set(live);
  try { // horas de menos uso (solo horas, sin datos de personas) para que el baifo se asome entonces
    const cand = []; for (let h = 9; h <= 23; h++) cand.push({ h, v: +hrsAvg[h] || 0 }); cand.sort((x, y) => x.v - y.v);
    await db.doc('meta/quiet').set({ ts: now, q: cand.slice(0, 6).map((x) => x.h).sort((x, y) => x - y) });
  } catch (e) { console.log('quiet:', e.message); }
  console.log('Estadisticas listas:', P.length, 'usuarios,', sources.length, 'fuentes,', ins.length, 'consejos');
}

(async () => {
  const now = Date.now();
  await taskPushes(now);
  const lv = await db.doc('statsapp/live').get();
  if (process.env.FORCE !== '1' && lv.exists && now - (+(lv.data() || {}).ts || 0) < 55 * 60000) { console.log('Stats: ya calculado hace menos de 55 min.'); return; }
  await build(now);
  await taskPushes(Date.now());
})().catch((e) => { console.error('Stats error:', e.message); process.exit(0); });
