const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
const a=admin.auth(); const now=Date.now(); let tok,n=0; const by={}, byp={}; let anon24=0, reg24=0;
do{ const r=await a.listUsers(1000,tok); tok=r.pageToken; r.users.forEach(u=>{ n++; const t=new Date(u.metadata.creationTime).getTime(); if(t>now-26*3600000){ const k=new Date(t).toISOString().slice(5,13); by[k]=(by[k]||0)+1; if(!u.providerData.length) anon24++; else { reg24++; const p=u.providerData[0].providerId; byp[p]=(byp[p]||0)+1; } } }); }while(tok);
console.log('R2|total',n,'| ultimas 26h: anonimos',anon24,'con cuenta',reg24,JSON.stringify(byp));
Object.keys(by).sort().forEach(k=>console.log('R2|'+k+'h altas '+by[k]));
const db=admin.firestore();
try{ const s=await db.collection('profiles').where('joined','>',now-26*3600000).count().get(); console.log('R2|perfiles nuevos 26h',s.data().count);}catch(e){console.log('R2|perfiles err',e.code||e.message);}
try{ const s=await db.collection('profiles').where('seen','>',now-3600000).count().get(); console.log('R2|activos ultima hora',s.data().count);}catch(e){console.log('R2|activos err',e.code||e.message);}
})().catch(e=>console.log('R2|error',e.code||e.message));
