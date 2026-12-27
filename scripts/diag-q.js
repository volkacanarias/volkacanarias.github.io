const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();
 const sn=await db.collection('spots').get(); const J=[],M=[]; sn.forEach(d=>{const v=d.data()||{}; if(/calma|jand/i.test((v.zone||'')+' '+(v.name||'')+' '+(v.area||''))) console.log('LISTA',d.id,'|',v.name,'|',v.zone,'|',v.island,'|',Object.keys(v).join(','));});
 sn.forEach(d=>{const v=d.data()||{}; const n=v.name||'';
  if(/sotavento/i.test(n)&&/costa calma/i.test(v.zone||'')) J.push({id:d.id,v}); if(/trasera/i.test(n)&&/mirador/i.test(n)) M.push({id:d.id,v});});
 console.log('candidatos Jandia:',J.map(x=>x.id+' | '+x.v.name+' | '+x.v.zone+' | '+x.v.island));
 if(J.length!==1||M.length!==1){console.log('ABORTO: no hay coincidencia unica',J.length,M.length);return;}
 const j=J[0],m=M[0].v;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Atlantic/Canary'}).format(new Date());
 const es=await db.collection('events').get(); let ch=0,rs=0,old=0;
 for(const d of es.docs){const e=d.data()||{};
  if(String(e.place||'')!==j.v.name) continue;
  if((e.date||'')<today){old++;continue;}
  await d.ref.update({title:('Quedada VOLKA · '+m.name).slice(0,80),place:String(m.name).slice(0,120),time:'20:00',
   desc:('Quedada organizada por VOLKA en '+(m.zone||m.island)+'. Respeto, discreción y consentimiento, siempre. Marca desde aquí si vas o te lo estás pensando.').slice(0,500)});
  ch++; console.log('actualizada',d.id,e.date);
  const r=await db.collection('eventrsvp').where('ev','==',d.id).get(); for(const z of r.docs){await z.ref.delete();rs++;}
 }
 for(const cn of ['spotedits','photoprops']){ for(const f of ['spot','sid','spotId']){ try{const q=await db.collection(cn).where(f,'==',j.id).get(); for(const z of q.docs) await z.ref.delete();}catch(e){} } }
 await db.doc('spots/'+j.id).delete();
 console.log('eventos cambiados:',ch,'| respuestas borradas:',rs,'| pasados ignorados:',old,'| lugar borrado');
})();
