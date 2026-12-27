const admin=require('firebase-admin'),fs=require('fs');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
(async()=>{const img=fs.readFileSync(__dirname+'/tortuga.b64','utf8').trim();
 await admin.firestore().doc('evimg/a_tortuga_discoteca').set({img,ts:Date.now(),by:'admin'});
 console.log('foto guardada para Tortuga');
})();
