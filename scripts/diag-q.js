const admin=require('firebase-admin');admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();const now=Date.now();
const P=await db.collection('profiles').where('name','==','DavidyDoramas').get();console.log('perfiles:',P.size);
for(const d of P.docs){const x=d.data();console.log('visto_hace_min',Math.round((now-(x.seen||0))/6e4),'creado_hace_dias',Math.round((now-(x.joined||0))/864e5*10)/10,'vis',x.vis,'tiene_loc',!!x.loc,'src',x.src||'-');
 try{const u=await admin.auth().getUser(d.id);console.log('proveedores',u.providerData.map(p=>p.providerId).join(',')||'anonimo','ultimo_login_h',Math.round((now-Date.parse(u.metadata.lastSignInTime))/36e5*10)/10);}catch(e){console.log('auth err',e.code);}
 const t=await db.doc('pushtokens/'+d.id).get();console.log('token_guardado',t.exists,t.exists?('edad_h '+Math.round((now-t.data().ts)/36e5*10)/10+' np '+JSON.stringify(t.data().np)):'');
 const m=await db.collection('dms/'+[d.id,(await db.collection('profiles').where('name','==','ADMINVOLKA').get()).docs[0].id].sort().join('_')+'/m').orderBy('ts','desc').limit(6).get();
 m.docs.forEach(q=>{const y=q.data();console.log('msg edad_min',Math.round((now-y.ts)/6e4),'de_el',y.from===d.id,'largo',(y.text||'').length,'img',!!y.img);});}
})().catch(e=>console.log('err',e.code||e.message));
