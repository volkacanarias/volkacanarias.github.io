const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{
 const db=admin.firestore(); const day=new Date().toISOString().slice(0,10);
 const sn=await db.collection('turnuse').where('ts','>',Date.now()-864e5).get();
 const ns=sn.docs.map(d=>d.data().n||0).sort((a,b)=>b-a);
 console.log('turnuse docs 24h',sn.size,'top n',JSON.stringify(ns.slice(0,5)),'day',day);
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
