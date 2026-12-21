const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
(async()=>{
  const mail=(require('fs').readFileSync('firestore.rules','utf8').match(/token\.email == '([^']+)'/)||[])[1];
  const me=(await admin.auth().getUserByEmail(mail)).uid;
  const now=Date.now(), H=4*3600000;
  const mp=await db.doc('meta/push').get(); console.log('meta/push.last hace (min):',mp.exists?Math.round((now-(mp.data().last||0))/60000):'n/a');
  for(const c of ['stories','instantes','ainst','events','messages','fires']){
    const sn=await db.collection(c).where('ts','>',now-H).get();
    const ts=sn.docs.map(d=>d.data());
    console.log(c,'ultimas 4h:',ts.length,'de otros:',ts.filter(x=>x.uid&&x.uid!==me).length,'tiempos(min atras):',ts.slice(0,8).map(x=>Math.round((now-x.ts)/60000)).join(','));
  }
  const t=await db.doc('pushtokens/'+me).get(); console.log('token admin hace (min):',Math.round((now-t.data().ts)/60000),'np:',JSON.stringify(t.data().np));
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
