const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const timeFor=(name)=>/apartadero/i.test(name)&&/elba/i.test(name)?'22:30':/playa|beach|dunas/i.test(name)?'11:00':'20:00';
(async()=>{
 const db=admin.firestore(), N='La Concha (Playa de la Caleta)';
 const sp=await db.collection('spots').where('name','==',N).get(); for(const d of sp.docs) await d.ref.delete(); console.log('sitio borrado:',sp.size);
 const ev=await db.collection('events').where('auto','==',true).get(); let del=0,upd=0; const by={};
 for(const d of ev.docs){ const x=d.data();
  if(x.place===N){ for(const cn of ['eventcomments','eventrsvp']){ const sn=await db.collection(cn).where('ev','==',d.id).get(); for(const z of sn.docs) await z.ref.delete(); } await d.ref.delete(); del++; continue; }
  const t=timeFor(String(x.place||'')); by[t]=(by[t]||0)+1; if(x.time!==t){ await d.ref.update({time:t}); upd++; } }
 console.log('quedadas borradas:',del,'| horas cambiadas:',upd,'| reparto:',JSON.stringify(by));
 const ap=ev.docs.filter(d=>/apartadero/i.test(d.data().place||'')).length; console.log('quedadas del apartadero:',ap);
})().catch(e=>{console.log('error',e.code||e.message);process.exit(1)});
