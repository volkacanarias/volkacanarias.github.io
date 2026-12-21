const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
(async()=>{
  const mail=(require('fs').readFileSync('firestore.rules','utf8').match(/token\.email == '([^']+)'/)||[])[1];
  const u=await admin.auth().getUserByEmail(mail);
  const t=await db.doc('pushtokens/'+u.uid).get();
  const all=await db.collection('pushtokens').get();
  console.log('tokens totales',all.size);
  if(!t.exists){ console.log('ADMIN: SIN token guardado'); return; }
  const d=t.data(); console.log('ADMIN token guardado hace (min):',Math.round((Date.now()-d.ts)/60000),'np:',JSON.stringify(d.np||{}));
  try{ const r=await admin.messaging().send({token:d.token,data:{title:'🔔 Prueba de VOLKA',body:'Si ves esto, los avisos funcionan en tu móvil',tag:'prueba'},webpush:{headers:{Urgency:'high',TTL:'600'}}}); console.log('ENVIO OK',r.slice(0,20)); }
  catch(e){ console.log('ENVIO ERROR',e.code); }
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
