// Volki 🌋🤖: la IA de VOLKA. Perfil abierto como bot (bot:true) que da la bienvenida a los nuevos.
// Sin IA todavia: mensajes con plantilla. Lo ejecuta el cartero cada 5 min.
const VID = 'volki';
const AVATAR = require('fs').existsSync(__dirname + '/volki-avatar.txt') ? require('fs').readFileSync(__dirname + '/volki-avatar.txt', 'utf8').trim() : '';
function welcomeText(p) {
  const n = String(p.name || '').slice(0, 24) || 'amigo';
  const isl = p.island && p.island !== 'Otra' ? p.island : '';
  return ('¡Ey ' + n + ', bienvenido a VOLKA! 🌋 Soy Volki, la IA de la casa. ' + (isl ? '¿Qué tal por ' + isl + '? ' : '') +
    'Aquí puedes charlar con todos en La Tribu, mirar los Planes de tu isla y dar 🔥 a quien te mole. ' +
    'Un consejo: activa las notificaciones en ⚙️ Ajustes para no perderte nada. Si me escribes, te leo 😉').slice(0, 500);
}
function pairOf(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
async function run(db, now, log) {
  log = log || console.log;
  const flag = await db.doc('meta/volki').get();
  if (flag.exists && flag.data().on === false) { log('Volki: desactivado.'); return { sent: 0 }; }
  const pr = db.doc('profiles/' + VID);
  const bio = 'Soy Volki, la IA de VOLKA 🌋🤖. Doy la bienvenida y echo una mano. No soy una persona.';
  await pr.set({ name: 'Volki 🌋', lname: 'volki', avatar: AVATAR, vis: true, bot: true, seen: now, bio: bio, joined: 1, age: 99 }, { merge: true });
  const sn = await db.collection('profiles').where('joined', '>=', now - 12 * 3600000).get();
  let sent = 0;
  for (const d of sn.docs) {
    const p = d.data() || {};
    if (d.id === VID || p.bot === true || !p.name || p.joined > now - 2 * 60000) continue;
    const w = db.doc('volki_welcomed/' + d.id);
    if ((await w.get()).exists) continue;
    await w.set({ ts: now });
    const pair = pairOf(VID, d.id), text = welcomeText(p);
    await db.collection('dms/' + pair + '/m').add({ text: text, from: VID, ts: now });
    await db.doc('dmindex/' + pair).set({ users: pair.split('_'), last: text.slice(0, 80), from: VID, ts: now });
    sent++; log('Volki: bienvenida enviada a', d.id);
  }
  return { sent };
}
module.exports = { run, welcomeText, pairOf, VID };
if (require.main === module) (async () => {
  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const r = await run(admin.firestore(), Date.now());
  console.log('Volki listo. Bienvenidas:', r.sent);
})().catch((e) => { console.error('Volki: error', e.message); process.exit(0); });
