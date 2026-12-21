const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
const RX=/alexindo29[^\s@]{0,6}?icloud(\.com)?/ig, APPLY=process.env.APPLY==='1';
function fix(v){ if(typeof v==='string'){ const n=v.replace(RX,'Jugar2'); return n; }
  if(Array.isArray(v)) return v.map(fix);
  if(v&&typeof v==='object'&&v.constructor===Object){ const o={}; for(const k in v) o[k]=fix(v[k]); return o; }
  return v; }
(async()=>{
  const cols=await db.listCollections();
  for(const c of cols){
    if(/chunk|token|archive/i.test(c.id)) continue;
    const snap=await c.get(); let m=0,w=0;
    for(const d of snap.docs){
      const x=d.data(), y=fix(x);
      if(JSON.stringify(x)!==JSON.stringify(y)){ m++;
        if(APPLY){ const up={}; for(const k in y) if(JSON.stringify(x[k])!==JSON.stringify(y[k])) up[k]=y[k]; if(/name/i.test(Object.keys(up).join())&&'lname' in x&&!up.lname) up.lname='jugar2'; await d.ref.update(up); w++; } }
      if(c.id==='profiles'&&x.lname&&/alexindo29/i.test(x.lname)&&APPLY){ await d.ref.update({lname:'jugar2'}); }
    }
    if(m) console.log(c.id,'docs',snap.size,'matches',m,'written',w);
  }
  console.log('collections',cols.map(c=>c.id).join(','));
  console.log('done apply='+APPLY);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
