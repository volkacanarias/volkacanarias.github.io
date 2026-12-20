const admin=require('firebase-admin'), fs=require('fs'), cp=require('child_process');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
function last(p,st){ try{ const o=cp.execSync('ffprobe -v error -select_streams '+st+' -show_entries packet=pts_time -of csv=p=0 '+p,{encoding:'utf8',maxBuffer:2e8}).split('\n').map(parseFloat).filter(x=>!isNaN(x)); return o.length?Math.max.apply(null,o):null; }catch(e){ return null; } }
(async()=>{
  let tot=0,bad=0,noaud=0,err=0;
  for(const col of ['vchunks','schunks']){
    const ids={}; let cur=null;
    while(true){ let q=db.collection(col).orderBy('ts').select('n','ts').limit(500); if(cur) q=q.startAfter(cur); const sn=await q.get(); if(sn.empty) break; sn.docs.forEach(d=>{ const m=/^(.+)_0$/.exec(d.id); if(m) ids[m[1]]={n:+d.data().n||1,ts:d.data().ts}; }); cur=sn.docs[sn.docs.length-1]; if(sn.size<500) break; }
    console.log(col,'videos',Object.keys(ids).length);
    for(const id of Object.keys(ids)){
      const n=Math.min(28,ids[id].n); let f='';
      try{ for(let i=0;i<n;i++){ const d=await db.doc(col+'/'+id+'_'+i).get(); f+=(d.data()||{}).d||''; } }catch(e){ err++; continue; }
      const m=/^data:([^;,]+)[^,]*;base64,/.exec(f); if(!m){ err++; continue; }
      const p='/tmp/v.'+(m[1].includes('webm')?'webm':'mp4'); fs.writeFileSync(p,Buffer.from(f.slice(m[0].length),'base64'));
      tot++; const v=last(p,'v:0'), a=last(p,'a:0');
      if(a===null){ noaud++; continue; }
      if(v===null||Math.abs(a-v)>2.5){ bad++; console.log('DESAJUSTE',col,id.slice(0,6),new Date(ids[id].ts).toISOString().slice(0,16),'imagen',v&&v.toFixed(1),'audio',a.toFixed(1)); }
    }
  }
  console.log('RESUMEN total',tot,'sin audio',noaud,'desajustados',bad,'ilegibles',err);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
