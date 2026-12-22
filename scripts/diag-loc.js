const admin=require('firebase-admin'),fs=require('fs');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
 const em=fs.readFileSync('firestore.rules','utf8').match(/token\.email == '([^']+)'/)[1];
 const u=await admin.auth().getUserByEmail(em);
 const ref=admin.firestore().doc('profiles/'+u.uid);
 const s=await ref.get();
 console.log('perfil existe:',s.exists,'| isla actual:',s.exists?s.data().island:'-','| tiene lat/lon:',s.exists&&typeof s.data().lat==='number');
 if(s.exists){ await ref.update({lat:28.5004,lon:-13.8627,island:'Fuerteventura'}); const n=(await ref.get()).data(); console.log('nuevo: isla',n.island,'lat/lon',n.lat,n.lon); }
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
