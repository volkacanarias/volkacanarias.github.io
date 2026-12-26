const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
function slotsOf(x){ const t=(String(x.name||'')+' '+String(x.zone||'')).toLowerCase(); if(/apartadero/.test(t)&&/elba/.test(t)) return ['noche']; if(/playa|beach|dunas/.test(t)) return ['mañana','tarde']; return ['tarde','noche']; }
(async()=>{
 const db=admin.firestore(); const sp=await db.collection('spots').get(); let n=0,by={};
 for(const d of sp.docs){ const x=d.data(); if(Array.isArray(x.slots)&&x.slots.length) continue; const s=slotsOf(x); await d.ref.update({slots:s}); n++; by[s.join('+')]=(by[s.join('+')]||0)+1; }
 console.log('lugares con franjas añadidas:',n,'de',sp.size,JSON.stringify(by));
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
