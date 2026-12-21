const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
(async()=>{
const r=db.doc('statshare_cfg/on'),c=await r.get();
console.log('RES|antes on='+(c.exists?String(c.data().on):'no existe'));
if(c.exists&&/^[0-9a-f]{32}$/.test(c.data().id||'')){await db.doc('statshare/'+c.data().id).delete();console.log('RES|copia compartida borrada');}
await r.set({on:false,ts:Date.now()});
const d=await r.get();console.log('RES|ahora on='+String(d.data().on));
})();
