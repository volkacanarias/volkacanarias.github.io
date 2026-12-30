const admin=require('firebase-admin');admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();const now=Date.now();
const K=(await db.collection('profiles').where('name','==','Knarion').get()).docs.map(d=>d.id);
const A=(await db.collection('profiles').where('name','==','ADMINVOLKA').get()).docs.map(d=>d.id);
console.log('knarion perfiles:',K.length,'admin perfiles:',A.length);
for(const k of K)for(const a of A){const pr=[k,a].sort().join('_');const ix=await db.doc('dmindex/'+pr).get();
 console.log('index existe:',ix.exists, ix.exists?('last_len '+String(ix.data().last||'').length+' edad_min '+Math.round((now-ix.data().ts)/6e4)+' from_admin '+(ix.data().from===a)):'');
 const m=await db.collection('dms/'+pr+'/m').orderBy('ts','desc').limit(8).get();
 m.docs.forEach(d=>{const x=d.data();console.log('msg edad_min',Math.round((now-x.ts)/6e4),'from_admin',x.from===a,'keys',Object.keys(x).join(','),'eph',!!x.eph,'exp',x.exp?Math.round((x.exp-now)/6e4):'-','textlen',(x.text||'').length,'imglen',(x.img||'').length);});}
})().catch(e=>console.log('err',e.code||e.message));
