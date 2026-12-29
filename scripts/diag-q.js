const admin=require('firebase-admin');
const { mergeProfiles } = require('../functions/merge.js');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
const DRY = process.env.DRY === '1';
(async()=>{
  const db=admin.firestore(), au=admin.auth();
  const sn=await db.collection('profiles').get();
  const by=n=>sn.docs.filter(d=>String((d.data()||{}).name||'').trim().toLowerCase()===n);
  const olds=by('juanjo'), news=by('juanjo_z0e');
  console.log('candidatos antiguo/nuevo:', olds.length, news.length);
  if(olds.length!==1||news.length!==1){ console.log('ABORTO: no es exactamente uno de cada'); return; }
  const O=olds[0].id, K=news[0].id;
  const uo=await au.getUser(O).catch(()=>null), uk=await au.getUser(K).catch(()=>null);
  console.log('antiguo anonimo:', uo&&uo.providerData.length===0, '| nuevo con cuenta:', uk&&uk.providerData.length>0);
  if(!uo||uo.providerData.length!==0||!uk||uk.providerData.length===0){ console.log('ABORTO: no cuadra anonimo->cuenta'); return; }
  const st=await mergeProfiles(db,K,O,{takeOld:true,dry:DRY});
  console.log(DRY?'SIMULACION':'HECHO', JSON.stringify(st));
})().catch(e=>{console.log('ERR',e.message);process.exit(0);});
