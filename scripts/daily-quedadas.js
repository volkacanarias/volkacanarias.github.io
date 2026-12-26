// Crea una quedada de cruising por isla y día (hoy + 9 días), rotando de lugar cada día.
// Idempotente: solo crea días posteriores a meta/quedadas.through, así lo que se borre a mano no reaparece.
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
const ISLANDS = ['Fuerteventura', 'Lanzarote', 'Gran Canaria', 'Tenerife', 'La Gomera', 'La Palma', 'El Hierro', 'La Graciosa'];
const AHEAD = 9;
// Hora de cada quedada: en la playa a las 11:00, el apartadero junto a los hoteles Elba a las 22:30, el resto a las 20:00.
const timeFor = (name) => /apartadero/i.test(name) && /elba/i.test(name) ? '22:30' : /playa|beach|dunas/i.test(name) ? '11:00' : '20:00';
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
const dayStr = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
(async () => {
  const now = Date.now();
  const today = dayStr(now);
  const metaRef = db.doc('meta/quedadas');
  const through = ((await metaRef.get()).data() || {}).through || '';
  const spotsSnap = await db.collection('spots').get();
  const byIsl = {};
  spotsSnap.docs.forEach((d) => { const v = d.data() || {}; if (v.name && ISLANDS.includes(v.island)) (byIsl[v.island] = byIsl[v.island] || []).push(v); });
  ISLANDS.forEach((i) => (byIsl[i] || []).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')));
  let made = 0, lastDay = through;
  for (let k = 0; k <= AHEAD; k++) {
    const ms = now + k * 86400000, date = dayStr(ms);
    if (through && date <= through) continue;
    const dayNum = Math.floor(ms / 86400000);
    for (let ii = 0; ii < ISLANDS.length; ii++) {
      const isl = ISLANDS[ii], list = byIsl[isl] || [];
      if (!list.length) continue;
      const sp = list[(dayNum + ii * 3) % list.length];
      const ref = db.doc('events/vq-' + slug(isl) + '-' + date);
      try {
        await ref.create({
          title: ('Quedada VOLKA · ' + sp.name).slice(0, 80),
          date, time: timeFor(String(sp.name)), place: String(sp.name).slice(0, 120), island: isl,
          desc: ('Quedada diaria organizada por VOLKA en ' + (sp.zone || isl) + '. Respeto, discreción y consentimiento, siempre. Marca desde aquí si vas o te lo estás pensando.').slice(0, 500),
          img: '', cat: 'cruising', uid: 'volka', name: 'VOLKA', auto: true, ts: now
        });
        made++;
      } catch (e) { if (!/ALREADY_EXISTS|already exists/i.test(String(e.message) + e.code)) console.log('error', isl, date, e.message); }
    }
    lastDay = date;
  }
  if (lastDay && lastDay !== through) await metaRef.set({ through: lastDay, ts: now }, { merge: true });
  // limpieza: quedadas automáticas de hace más de 2 días
  const cut = dayStr(now - 2 * 86400000);
  const old = await db.collection('events').where('auto', '==', true).get();
  let del = 0;
  for (const d of old.docs) {
    if ((d.data().date || '') < cut) {
      for (const cn of ['eventcomments', 'eventrsvp']) { const sn = await db.collection(cn).where('ev', '==', d.id).get(); for (const z of sn.docs) await z.ref.delete(); }
      await d.ref.delete(); del++;
    }
  }
  console.log('Quedadas creadas:', made, '· hasta', lastDay, '· limpiadas:', del);
})().catch((e) => { console.error(e); process.exit(1); });
