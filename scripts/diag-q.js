const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
const db=admin.firestore();
(async()=>{
  const now=Date.now();
  const l=await db.collection('lives').get();
  console.log('lives docs',l.size);
  l.forEach(d=>{const v=d.data(); console.log('live ad=',v.ad===true,'ts_age_min',Math.round((now-(+v.ts||0))/60000),'hb_age_s',Math.round((now-(+v.hb||0))/1000));});
  const lp=await db.collection('livepush').get();
  console.log('livepush docs',lp.size);
  lp.forEach(d=>console.log('livepush age_min',Math.round((now-(+d.data().ts||0))/60000)));
  const t=await db.collection('pushtokens').get();
  let tk=0,ad=0,lf=0,liveFalse=0;
  t.forEach(d=>{const v=d.data()||{}; if(v.token) tk++; const np=v.np||{}; if(np._ad===true) ad++; if(np.live===false) liveFalse++;});
  console.log('pushtokens',t.size,'with token',tk,'np._ad true',ad,'np.live false',liveFalse);
})().catch(e=>{console.log('err',e.code||e.message);process.exit(1);});
