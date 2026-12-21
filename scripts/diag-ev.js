const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
(async()=>{const s=await admin.firestore().collection('events').get();let auto=0;
s.docs.forEach(d=>{const v=d.data();if(v.auto){auto++;return;}console.log('EV|'+d.id+'|'+(v.date||'')+'|'+(v.cat||'')+'|'+String(v.title||'').slice(0,70)+'|'+String(v.desc||'').slice(0,90).replace(/\n/g,' '));});
console.log('auto',auto,'total',s.size);})();
