const admin=require('firebase-admin');admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();const s=await db.collection('aends').get();const now=Date.now();
console.log('aends total:',s.size);s.docs.forEach((d,i)=>{const x=d.data();console.log('doc',i,'edad_horas:',Math.round((now-x.ts)/36e5*10)/10);});
const l=await db.collection('lives').where('ad','==',true).get();console.log('lives+18 activos:',l.size);})().catch(e=>console.log('err',e.code||e.message));
