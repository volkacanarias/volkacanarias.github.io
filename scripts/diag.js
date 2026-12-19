const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{const db=admin.firestore();const sn=await db.collection('profiles').get();const now=Date.now();
let t=0,loc=0,rec=0,both=0,nomap=0,online=0,noseen=0;
sn.docs.forEach(d=>{const v=d.data();t++;const s=typeof v.seen==='number'?v.seen:(typeof v.joined==='number'?v.joined:0);const r=s&&now-s<=7*864e5;const l=typeof v.lat==='number'&&typeof v.lon==='number';if(!s)noseen++;if(l)loc++;if(r)rec++;if(l&&r)both++;if(v.nomap===true)nomap++;if(typeof v.seen==='number'&&now-v.seen<3e5)online++;});
console.log('total',t,'conUbicacion',loc,'activos7d',rec,'ambos',both,'nomap',nomap,'online5m',online,'sinseen',noseen);})();
