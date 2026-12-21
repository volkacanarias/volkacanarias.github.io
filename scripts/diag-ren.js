const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(); const NEW='Jugar2';
const hnd=(n)=>(String(n||'').replace(/[^\p{L}\p{N}._-]+/gu,'').slice(0,24)||'anonimo').toLowerCase();
(async()=>{
  const all=await db.collection('profiles').select('name','joined').get();
  const hit=all.docs.filter(d=>/alexindo29.*icloud/i.test(String((d.data()||{}).name||'')));
  const clash=all.docs.filter(d=>hnd((d.data()||{}).name)===hnd(NEW));
  console.log('coincidencias',hit.length,'nombre ya usado',clash.length);
  if(hit.length!==1||clash.length){ console.log('ABORTO'); return; }
  const d=hit[0], old=(d.data()||{}).name;
  await d.ref.update({name:NEW});
  const ms=await db.collection('messages').where('uid','==',d.id).get(); let k=0;
  for(const m of ms.docs){ if((m.data()||{}).name===old){ await m.ref.update({name:NEW}); k++; } }
  console.log('RESUMEN perfil renombrado, mensajes actualizados',k);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
