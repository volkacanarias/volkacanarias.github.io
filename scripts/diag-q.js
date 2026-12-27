const admin=require('firebase-admin'),fs=require('fs');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore(); const img=fs.readFileSync(__dirname+'/jungle.b64','utf8').trim();
 const es=await db.collection('events').get(); let n=0;
 for(const d of es.docs){const e=d.data()||{}; if(!/jungle/i.test((e.title||'')+' '+(e.place||''))) continue;
  await d.ref.update({img}); n++; console.log('foto puesta',d.id,e.date); }
 console.log('eventos actualizados:',n);
})();
