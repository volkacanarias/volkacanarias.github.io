const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{const db=admin.firestore();const sn=await db.collection('spots').get();
console.log('spots',sn.size);
sn.docs.forEach(d=>{const v=d.data();console.log('spot',d.id,JSON.stringify({name:v.name,island:v.island,ts:v.ts,hasUid:!!v.uid,byAdmin:v.by,lat:v.lat,img:String(v.img||'').length>0}));});
const rp=await db.collection('reports').get();let n=0;rp.docs.forEach(d=>{const v=d.data();if(String(v.mid||'').startsWith('spotedit:')){n++;console.log('spotedit',d.id,v.ts,JSON.stringify(v.uid),String(v.text||'').slice(0,40));}});
console.log('reports',rp.size,'spotedit',n);})();
