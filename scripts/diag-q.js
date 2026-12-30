const admin=require('firebase-admin');admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();const now=Date.now();
const s=await db.collection('instantes').where('ts','>=',now-30*3600e3).get();console.log('instantes ultimas 30h:',s.size);
s.docs.forEach(d=>{const x=d.data();console.log('edad_min',Math.round((now-x.ts)/6e4),'keys',Object.keys(x).join(','),'eph',x.eph||0);});
const a=await db.collection('ainst').where('ts','>=',now-30*3600e3).get();console.log('ainst 30h:',a.size);
const l=await db.doc('statsapp/live').get();const S=(l.data()||{}).S||{};console.log('live ts edad_min',Math.round((now-(l.data()||{}).ts)/6e4),'S.ins',JSON.stringify((S.ins||[]).slice(-4)),'dias',JSON.stringify((S.days||[]).slice(-3)));
const st=await db.doc('statsapp/state').get();const dd=(st.data()||{}).days||{};Object.keys(dd).sort().slice(-3).forEach(k=>console.log(k,'ins',dd[k].m&&dd[k].m.ins,'fin',!!dd[k].fin));
})().catch(e=>console.log('err',e.code||e.message));
