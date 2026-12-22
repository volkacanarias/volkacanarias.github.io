const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
const a=admin.auth(); const by={}; let tok, n=0, anon=0, last=0;
do{ const r=await a.listUsers(1000,tok); tok=r.pageToken; r.users.forEach(u=>{ n++; const t=new Date(u.metadata.creationTime).getTime(); if(t>last) last=t; if(!u.providerData.length) anon++; const k=new Date(t).toISOString().slice(0,13); if(t>Date.now()-72*3600000) by[k]=(by[k]||0)+1; }); }while(tok);
console.log('REG|usuarios totales',n,'anonimos',anon,'ultimo alta',new Date(last).toISOString());
Object.keys(by).sort().forEach(k=>console.log('REG|'+k+'h altas '+by[k]));
try{ const c=await a.projectConfigManager().getProjectConfig(); console.log('REG|config keys',Object.keys(c.toJSON?c.toJSON():c).join(',')); }catch(e){ console.log('REG|config err',e.code||e.message); }
const db=admin.firestore(); const s=await db.collection('profiles').where('joined','>',Date.now()-48*3600000).count().get(); console.log('REG|perfiles nuevos 48h',s.data().count);
})().catch(e=>console.log('REG|error',e.code||e.message));
