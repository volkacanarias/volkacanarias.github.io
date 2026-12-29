const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
const db=admin.firestore();
(async()=>{
  const s=await db.collection('events').where('pl','==',true).get();
  const ids=[];
  s.forEach(d=>{const v=d.data(); if(String(v.desc||'').indexOf('Creada automáticamente')===0) ids.push(d.id);});
  console.log('auto events found',s.size,'matching',ids.length);
  let nr=0;
  for(const id of ids){
    const r=await db.collection('eventrsvp').where('ev','==',id).get();
    const b=db.batch(); r.forEach(x=>{b.delete(x.ref);nr++;}); b.delete(db.doc('events/'+id)); await b.commit();
  }
  console.log('deleted events',ids.length,'rsvps',nr);
  const left=await db.collection('events').where('pl','==',true).get();
  console.log('remaining pl events',left.size);
})().catch(e=>{console.log('err',e.code||e.message);process.exit(1);});
