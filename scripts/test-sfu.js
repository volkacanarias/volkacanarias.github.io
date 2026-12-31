const admin = require('firebase-admin'); const fs = require('fs'); const { chromium } = require('playwright');
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.SA)) });
(async () => {
  const cfg = fs.readFileSync('firebase-config.js', 'utf8'); const key = /apiKey:\s*"([^"]+)"/.exec(cfg)[1];
  const html = fs.readFileSync('index.html', 'utf8'); const a = html.indexOf('var SFU_URL='), b = html.indexOf('/* publicar (host o invitado) */');
  const code = html.slice(a, b); const cap = html.slice(html.indexOf('function capBitrate'), html.indexOf('/* publicar (host o invitado) */') );
  const capFn = /function capBitrate[^\n]*\n/.exec(html)[0];
  const tok = await admin.auth().createCustomToken('sfu-test-uid');
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage();
  pg.on('console', (m) => console.log('page:', m.text().slice(0, 200)));
  await pg.goto('https://volkacanarias.com/legal.html');
  await pg.addScriptTag({ url: 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js' });
  await pg.addScriptTag({ url: 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js' });
  const res = await pg.evaluate(async ({ code, capFn, tok, key }) => {
    firebase.initializeApp({ apiKey: key, projectId: 'volka-canarias', authDomain: 'volka-canarias.firebaseapp.com' });
    await firebase.auth().signInWithCustomToken(tok);
    (0, eval)(capFn + '\n' + code + '\nwindow.__t={sfuPublish:sfuPublish,sfuSub:sfuSub};');
    const out = {};
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 }, audio: true });
    const s = { stream };
    try { out.sid = await window.__t.sfuPublish(s); out.pub = 'ok'; } catch (e) { out.pub = 'fallo ' + e.message; return out; }
    out.viewers = [];
    for (let i = 0; i < 3; i++) {
      const v = document.createElement('video'); v.muted = true; v.autoplay = true; document.body.appendChild(v);
      const P = { pane: { v } };
      try { await window.__t.sfuSub(P, {}, () => true, out.sid); } catch (e) { out.viewers.push('sub fallo ' + e.message); continue; }
      let fr = 0; for (let k = 0; k < 20 && fr < 5; k++) { await new Promise((r) => setTimeout(r, 500)); const st = await P.pc.getStats(); st.forEach((x) => { if (x.type === 'inbound-rtp' && (x.kind || x.mediaType) === 'video') fr = x.framesDecoded || 0; }); }
      out.viewers.push('frames ' + fr);
    }
    return out;
  }, { code, capFn, tok, key });
  console.log('RESULTADO', JSON.stringify(res).replace(/[0-9a-f]{32,}/g, '<id>'));
  await br.close();
  try { await admin.auth().deleteUser('sfu-test-uid'); } catch (e) {}
  process.exit(0);
})().catch((e) => { console.log('ERROR', e.message); process.exit(0); });
