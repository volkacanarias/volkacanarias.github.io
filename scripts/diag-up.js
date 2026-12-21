const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(); const t0=Date.UTC(2026,11,21,0,20);
(async()=>{
  for(const col of ['vchunks','archchunks']){
    const sn=await db.collection(col).where('ts','>',t0).select('n','i','ts').get(); const g={};
    sn.docs.forEach(d=>{ const m=/^(.+)_(\d+)$/.exec(d.id); if(!m) return; const x=d.data(); (g[m[1]]=g[m[1]]||{n:x.n,idx:[],ts:x.ts}).idx.push(+m[2]); });
    console.log(col,'subidas desde 00:20:',Object.keys(g).length);
    Object.keys(g).forEach(id=>console.log(' ',col,id.slice(0,5),'esperados',g[id].n,'guardados',g[id].idx.length,'indices',g[id].idx.sort((a,b)=>a-b).join(','),'hora',new Date(g[id].ts).toISOString().slice(11,19)));
  }
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
