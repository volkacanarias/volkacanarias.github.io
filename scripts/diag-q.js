const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const db=admin.firestore();
 const sn=await db.collection('spots').get(); let sp=null;
 sn.forEach(d=>{const v=d.data()||{}; if(/trasera/i.test(v.name||'')&&/mirador/i.test(v.name||'')) sp=v;});
 if(!sp){console.log('spot no encontrado');return;}
 console.log('spot:',sp.name,'|',sp.island,'|',sp.zone);
 const id='events/vq-fuerteventura-2026-12-28'; const ref=db.doc(id); const ex=await ref.get();
 console.log('existente:',ex.exists?(ex.data().place+' '+ex.data().time):'no');
 await ref.set({title:('Quedada VOLKA · '+sp.name).slice(0,80),date:'2026-12-28',time:'20:00',place:String(sp.name).slice(0,120),island:sp.island,
  desc:('Quedada organizada por VOLKA en '+(sp.zone||sp.island)+'. Respeto, discreción y consentimiento, siempre. Marca desde aquí si vas o te lo estás pensando.').slice(0,500),
  img:'',cat:'cruising',uid:'volka',name:'VOLKA',auto:true,ts:Date.now()});
 console.log('evento creado',id);
})();
