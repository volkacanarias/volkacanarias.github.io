const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
(async () => {
  const cfg = require('fs').readFileSync('firebase-config.js', 'utf8');
  const key = (cfg.match(/apiKey\s*:\s*["']([^"']+)["']/) || [])[1];
  const tok = await admin.auth().createCustomToken('diag-turn-test');
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, returnSecureToken: true }) });
  const j = await r.json();
  console.log('login', r.status, !!j.idToken);
  const t = await fetch('https://europe-west1-volka-canarias.cloudfunctions.net/turn', { headers: { Authorization: 'Bearer ' + j.idToken } });
  console.log('turn status', t.status);
  const b = await t.json().catch(() => ({}));
  const ice = b.iceServers || [];
  console.log('servidores', ice.length, 'urls', ice.map(s => (Array.isArray(s.urls) ? s.urls.length : 1)).join(','), 'con credencial', ice.filter(s => s.username && s.credential).length, 'error', b.error || '-');
  await admin.firestore().doc('turnuse/diag-turn-test_' + new Date().toISOString().slice(0, 10)).delete().catch(() => {});
  await admin.auth().deleteUser('diag-turn-test').catch(() => {});
})().catch(e => { console.log('fallo', e.code || e.message); });
