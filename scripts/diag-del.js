const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(); const PRE=['D26LNP','d8GlR6','utFhfr','eGfyuV'];
(async()=>{
  const ids={}; let cur=null;
  while(true){ let q=db.collection('vchunks').orderBy('ts').select('n').limit(500); if(cur) q=q.startAfter(cur); const sn=await q.get(); if(sn.empty) break; sn.docs.forEach(d=>{ const m=/^(.+)_(\d+)$/.exec(d.id); if(m&&PRE.includes(m[1].slice(0,6))) (ids[m[1]]=ids[m[1]]||[]).push(d.ref); }); cur=sn.docs[sn.docs.length-1]; if(sn.size<500) break; }
  const full=Object.keys(ids); console.log('ids encontrados',full.length);
  if(full.length!==4){ console.log('ABORTO: no son 4'); return; }
  const vcs=new Set(full.map(i=>'vc:'+i));
  let nch=0, nref=0;
  // documentos que apuntan al vídeo
  for(const col of ['instantes','ainst']){ for(const v of vcs){ const sn=await db.collection(col).where('vid','==',v).get(); for(const d of sn.docs){ await d.ref.delete(); nref++; console.log('ref borrada en',col); } } }
  const pr=await db.collection('profiles').select().get();
  for(const p of pr.docs){ for(const sub of ['albums','aalbums']){ const sn=await db.collection(sub+'/'+p.id+'/p').get(); for(const d of sn.docs){ const v=(d.data()||{}).vid; if(typeof v==='string'&&vcs.has(v)){ await d.ref.delete(); nref++; console.log('ref borrada en',sub); } } } }
  for(const id of full){ for(const r of ids[id]){ await r.delete(); nch++; } }
  console.log('RESUMEN trozos borrados',nch,'referencias borradas',nref);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
