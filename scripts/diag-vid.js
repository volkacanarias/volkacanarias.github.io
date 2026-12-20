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
    try{ console.log(cp.execSync('ffprobe -v error -show_entries format=format_name,duration,bit_rate:stream=codec_type,codec_name,profile,width,height,r_frame_rate,avg_frame_rate,duration,nb_frames,pix_fmt -of default=nw=1 '+p,{encoding:'utf8'})); }catch(e){ console.log('ffprobe no disponible o error',String(e.message).slice(0,80)); }
    try{ const o=cp.execSync('ffprobe -v error -select_streams v:0 -show_entries packet=pts_time,flags -of csv=p=0 '+p,{encoding:'utf8',maxBuffer:1e8}).split('\n').filter(l=>l.includes('K')).map(l=>l.split(',')[0]).slice(0,30); console.log('keyframes(s):',o.join(' ')); }catch(e){ console.log('sin keyframes'); }
  }
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
