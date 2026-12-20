const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
function dims(d){ try{ const b=Buffer.from(String(d).split(',')[1]||'','base64'); let i=2; while(i<b.length){ if(b[i]!==0xFF){i++;continue;} const m=b[i+1]; if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC){ return b.readUInt16BE(i+7)+'x'+b.readUInt16BE(i+5); } i+=2+b.readUInt16BE(i+2); } }catch(e){} return '?'; }
(async()=>{
  const sn=await db.collection('profiles').orderBy('joined','desc').limit(12).get();
  for(const d of sn.docs){ const v=d.data(); const al=await db.doc('albums/'+d.id+'/p/main').get();
    const mins=Math.round((Date.now()-(v.joined||0))/60000);
    console.log(d.id.slice(0,6),'hace',mins,'min','| avatar:',typeof v.avatar==='string'&&v.avatar?(v.avatar.length+'ch '+dims(v.avatar)):'no','| main:',al.exists?((al.data().img||'').length+'ch '+dims(al.data().img||'')):'NO EXISTE','| cuenta:',v.acct?'si':'no'); }
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
