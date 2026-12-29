'use strict';
// Traspasa todo lo del perfil O (antiguo) al perfil K (el que se conserva). Admin SDK.
// opts: { takeOld: true -> la foto/datos/nombre del antiguo mandan; dry: true -> solo cuenta }
async function mergeProfiles(db, K, O, opts) {
  opts = opts || {};
  const dry = !!opts.dry, take = !!opts.takeOld;
  const stat = {};
  const bump = (k, n) => { stat[k] = (stat[k] || 0) + (n === undefined ? 1 : n); };
  const kRef = db.doc('profiles/' + K), oRef = db.doc('profiles/' + O);
  const [kSn, oSn] = await Promise.all([kRef.get(), oRef.get()]);
  if (!oSn.exists) throw new Error('no existe el perfil antiguo');
  const kd = kSn.exists ? kSn.data() : {}, od = oSn.data() || {};
  const nm = String(take ? (od.name || kd.name || '') : (kd.name || ''));
  const q = async (col, f, v) => (await db.collection(col).where(f, '==', v).get()).docs;
  async function moveDoc(col, oldId, newId, data) {
    if (oldId !== newId) { const ex = await db.doc(col + '/' + newId).get(); if (!ex.exists && !dry) await db.doc(col + '/' + newId).set(data); }
    if (!dry) await db.doc(col + '/' + oldId).delete();
    bump(col);
  }
  const upd = [['messages', 'name'], ['stories', 'name'], ['instantes', 'name'], ['events', 'name'], ['storycomments', 'name'], ['eventcomments', 'name'], ['spots', 'by']];
  for (const [col, fld] of upd) {
    for (const d of await q(col, 'uid', O)) { const p = { uid: K }; p[fld] = nm; if (!dry) await d.ref.update(p); bump(col); }
  }
  for (const d of await q('eventrsvp', 'uid', O)) { const x = d.data(); await moveDoc('eventrsvp', d.id, x.ev + '_' + K, Object.assign({}, x, { uid: K })); }
  for (const d of await q('storylikes', 'uid', O)) { const x = d.data(); await moveDoc('storylikes', d.id, x.story + '_' + K, Object.assign({}, x, { uid: K })); }
  for (const d of await q('fires', 'from', O)) { const f = d.data(); if (f.to === K) { if (!dry) await d.ref.delete(); } else await moveDoc('fires', d.id, f.to + '_' + K, Object.assign({}, f, { from: K })); }
  for (const d of await q('fires', 'to', O)) { const f = d.data(); if (f.from === K) { if (!dry) await d.ref.delete(); } else await moveDoc('fires', d.id, K + '_' + f.from, Object.assign({}, f, { to: K })); }
  for (const d of (await db.collection('albums/' + O + '/p').get()).docs) { if (!dry) { await db.doc('albums/' + K + '/p/' + d.id).set(d.data()); await d.ref.delete(); } bump('albums'); }
  for (const d of await q('albumgrants', 'owner', O)) { const g = d.data(); if (g.to === K) { if (!dry) await d.ref.delete(); } else await moveDoc('albumgrants', d.id, K + '_' + g.to, { owner: K, to: g.to }); }
  for (const d of await q('albumgrants', 'to', O)) { const g = d.data(); if (g.owner === K) { if (!dry) await d.ref.delete(); } else await moveDoc('albumgrants', d.id, g.owner + '_' + K, { owner: g.owner, to: K }); }
  for (const d of await q('blocks', 'by', O)) { const b = d.data(); if (b.blocked === K) { if (!dry) await d.ref.delete(); } else await moveDoc('blocks', d.id, K + '_' + b.blocked, { by: K, blocked: b.blocked }); }
  for (const d of await q('blocks', 'blocked', O)) { const b = d.data(); if (b.by === K) { if (!dry) await d.ref.delete(); } else await moveDoc('blocks', d.id, b.by + '_' + K, { by: b.by, blocked: K }); }
  const ix = (await db.collection('dmindex').where('users', 'array-contains', O).get()).docs;
  for (const ixd of ix) {
    const x = ixd.data(), other = (x.users || []).filter(u => u !== O)[0], msgs = (await db.collection('dms/' + ixd.id + '/m').get()).docs;
    if (!other || other === K) { if (!dry) { for (const m of msgs) await m.ref.delete(); await ixd.ref.delete(); } continue; }
    const np = K < other ? K + '_' + other : other + '_' + K;
    for (const m of msgs) { const md = m.data(); if (!dry) { await db.doc('dms/' + np + '/m/' + m.id).set(Object.assign({}, md, { from: md.from === O ? K : md.from })); await m.ref.delete(); } bump('dms'); }
    const ex = await db.doc('dmindex/' + np).get();
    if (!dry && (!ex.exists || ((ex.data() || {}).ts || 0) < (x.ts || 0))) await db.doc('dmindex/' + np).set({ users: np.split('_'), last: x.last || '', from: x.from === O ? K : x.from, ts: x.ts || 0 });
    if (!dry) await ixd.ref.delete();
    bump('chats');
  }
  const patch = {};
  ['avatar', 'bio', 'age', 'gender', 'into', 'soc', 'island', 'lat', 'lon'].forEach(k => {
    const kv = kd[k], ov = od[k];
    const empty = (kv === undefined || kv === null || kv === '' || (Array.isArray(kv) && !kv.length));
    const ovOk = ov !== undefined && ov !== null && ov !== '' && !(Array.isArray(ov) && !ov.length);
    if ((empty || take) && ovOk) patch[k] = ov;
  });
  if (take && od.name) patch.name = String(od.name);
  if (kSn.exists) { if (!dry && Object.keys(patch).length) await kRef.update(patch); }
  else if (!dry) await kRef.set(Object.assign({}, od, patch));
  bump('campos_perfil', Object.keys(patch).length);
  if (!dry) { await db.doc('merged/' + O).set({ to: K, ts: Date.now() }); await oRef.delete(); }
  return stat;
}
module.exports = { mergeProfiles };
