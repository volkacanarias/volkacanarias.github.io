const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{ const db=admin.firestore(); const sp=await db.collection('spots').get(); let n=0;
 for(const d of sp.docs){ const x=d.data(); const t=(String(x.name||'')+' '+String(x.zone||'')).toLowerCase(); if(/apartadero/.test(t)&&/elba/.test(t)){ await d.ref.update({slots:['noche','medianoche']}); n++; } }
 console.log('apartaderos actualizados:',n); })().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
