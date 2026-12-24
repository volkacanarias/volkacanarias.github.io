const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
 const s=await admin.firestore().collection('rdstat').get();
 const byDay={},users={},tot={};
 s.forEach(d=>{const x=d.data();users[x.day]=(users[x.day]||new Set()).add(x.uid);
  for(const k in (x.c||{})){const k2=k.replace(/_[A-Za-z0-9]{20,}/g,'_*');byDay[x.day]=(byDay[x.day]||0)+x.c[k];tot[k2]=(tot[k2]||0)+x.c[k];}});
 for(const d of Object.keys(users).sort())console.log('dia',d,'usuarios',users[d].size,'lecturas',byDay[d],'por usuario',Math.round(byDay[d]/users[d].size));
 const all=Object.entries(tot).sort((a,b)=>b[1]-a[1]);const sum=all.reduce((a,b)=>a+b[1],0);
 console.log('TOTAL',sum);all.slice(0,8).forEach(([k,v])=>console.log(String(v).padStart(8),(100*v/sum).toFixed(1)+'%',k));
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
