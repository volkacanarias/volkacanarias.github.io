const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
 const s=await admin.firestore().collection('rdstat').get();
 const byDay={},tot={},users={};let first=1e15,last=0;
 s.forEach(d=>{const x=d.data();users[x.day]=(users[x.day]||new Set()).add(x.uid);if(x.ts){first=Math.min(first,x.ts);last=Math.max(last,x.ts);}
  for(const k in (x.c||{})){const k2=k.replace(/_[A-Za-z0-9]{20,}/g,'_*');byDay[x.day]=byDay[x.day]||{};byDay[x.day][k2]=(byDay[x.day][k2]||0)+x.c[k];tot[k2]=(tot[k2]||0)+x.c[k];}});
 console.log('docs',s.size,'desde',new Date(first).toISOString(),'hasta',new Date(last).toISOString());
 for(const d in users)console.log('dia',d,'usuarios',users[d].size);
 const all=Object.entries(tot).sort((a,b)=>b[1]-a[1]);const sum=all.reduce((a,b)=>a+b[1],0);
 console.log('TOTAL lecturas listeners',sum);
 all.slice(0,25).forEach(([k,v])=>console.log(String(v).padStart(8),(100*v/sum).toFixed(1)+'%',k));
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
