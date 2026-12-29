const admin=require('firebase-admin');
const { mergeProfiles } = require('../functions/merge.js');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.SA))});
const DRY = process.env.DRY === '1';
(async()=>{
  const db=admin.firestore(), au=admin.auth();
  const sn=await db.collection('profiles').get();
  const by=n=>sn.docs.filter(d=>String((d.data()||{}).name||'').trim().toLowerCase()===n);
  const both=by('juanjo');
  console.log('perfiles con ese nombre:', both.length);
  if(both.length!==2){ console.log('ABORTO: no son exactamente 2'); return; }
  const info=[];
  for(const d of both){ const u=await au.getUser(d.id).catch(()=>null); info.push({id:d.id,anon:!!u&&u.providerData.length===0,acct:!!u&&u.providerData.length>0}); }
  console.log('anonimos/con cuenta:', info.filter(i=>i.anon).length, info.filter(i=>i.acct).length);
  const oi=info.filter(i=>i.anon), ki=info.filter(i=>i.acct);
  if(oi.length!==1||ki.length!==1){ console.log('ABORTO: no cuadra 1 anonimo + 1 con cuenta'); return; }
  const O=oi[0].id, K=ki[0].id;
  const st=await mergeProfiles(db,K,O,{takeOld:true,dry:DRY});
  console.log(DRY?'SIMULACION':'HECHO', JSON.stringify(st));
})().catch(e=>{console.log('ERR',e.message);process.exit(0);});
