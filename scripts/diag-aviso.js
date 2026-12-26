const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{
 const db=admin.firestore();
 const r=await db.collection('reports').add({mid:'perfil',text:'PRUEBA de aviso al administrador (se borra sola)',name:'prueba',uid:'prueba',by:'prueba',ts:Date.now()});
 console.log('creada');
 await new Promise(s=>setTimeout(s,20000));
 await r.delete(); console.log('borrada');
})();
