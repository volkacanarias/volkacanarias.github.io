const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{
 const db=admin.firestore();
 const sp=await db.collection('spots').get();
 console.log('spots',sp.size);
 sp.docs.forEach(d=>{const x=d.data();console.log('S|'+d.id+'|'+x.island+'|'+x.name+'|'+(x.zone||'')+'|'+String(x.desc||'').slice(0,90).replace(/\s+/g,' '));});
 const ev=await db.collection('events').where('auto','==',true).get();
 const by={};ev.docs.forEach(d=>{const x=d.data();by[x.time]=(by[x.time]||0)+1;});
 console.log('auto events',ev.size,JSON.stringify(by));
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
