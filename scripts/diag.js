const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{const db=admin.firestore();const sn=await db.collection('profiles').get();const now=Date.now();let n=0;
sn.docs.forEach(d=>{const v=d.data();if(!/el[ií]as/i.test(String(v.name||'')))return;n++;
console.log('match#'+n,JSON.stringify({id:d.id.slice(0,6),vis:v.vis,hasAvatar:String(v.avatar||'').length>=100,seenAgoMin:v.seen?Math.round((now-v.seen)/6e4):null,joinedAgoH:v.joined?Math.round((now-v.joined)/36e5):null,hasLoc:typeof v.lat==='number',gender:!!v.gender,island:!!v.island}));});
console.log('total profiles',sn.size,'matches',n);})();
