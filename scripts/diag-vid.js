const admin=require('firebase-admin'), fs=require('fs'), cp=require('child_process');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
(async()=>{
  const t0=Date.UTC(2026,11,20,23,28), t1=Date.UTC(2026,11,20,23,40);
  const sn=await db.collection('vchunks').where('ts','>',t0).where('ts','<',t1).get();
  const g={}; sn.docs.forEach(d=>{ const m=/^(.+)_(\d+)$/.exec(d.id); if(!m) return; (g[m[1]]=g[m[1]]||{})[+m[2]]=d.data(); });
  for(const id of Object.keys(g)){
    const ch=g[id], n=Object.keys(ch).length, f=Object.keys(ch).sort((a,b)=>a-b).map(k=>ch[k].d).join('');
    const m=/^data:([^;,]+)[^,]*;base64,/.exec(f); if(!m){ console.log(id.slice(0,6),'sin cabecera'); continue; }
    const buf=Buffer.from(f.slice(m[0].length),'base64'); const p='/tmp/v_'+id.slice(0,6)+(m[1].includes('webm')?'.webm':'.mp4'); fs.writeFileSync(p,buf);
    console.log('VIDEO',id.slice(0,6),'mime',m[1],'chunks',n,'bytes',buf.length);
    for(const st of ['v:0','a:0']){ try{ const L=cp.execSync('ffprobe -v error -select_streams '+st+' -show_entries packet=pts_time,size -of csv=p=0 '+p,{encoding:'utf8',maxBuffer:1e8}).split('\n').filter(Boolean).map(l=>l.split(',')).map(a=>({t:parseFloat(a[0]),z:+a[1]})).filter(o=>!isNaN(o.t)).sort((a,b)=>a.t-b.t); let gaps=[]; for(let k=1;k<L.length;k++){ const d=L[k].t-L[k-1].t; if(d>0.25) gaps.push(L[k-1].t.toFixed(2)+'->'+L[k].t.toFixed(2)); } console.log(st,'paquetes',L.length,'primero',L[0]&&L[0].t,'ultimo',L[L.length-1]&&L[L.length-1].t,'huecos>0.25s:',gaps.slice(0,12).join(' ')||'ninguno'); }catch(e){ console.log(st,'error',String(e.message).slice(0,60)); } }
    try{ const r=cp.spawnSync('ffmpeg',['-v','error','-i',p,'-f','null','-'],{encoding:'utf8'}); console.log('errores decodificando:',(r.stderr||'').split('\n').filter(Boolean).slice(0,6).join(' | ')||'ninguno'); }catch(e){}
  }
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
