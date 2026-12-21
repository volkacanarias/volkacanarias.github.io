const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();
(async()=>{
const now=Date.now();
const cols=['profiles','fires','stories','storylikes','storycomments','events','evimg','spots','eventrsvp','eventcomments','ainst','ainstlikes','ainstcom','achat','messages','instagrams','instants','instlikes','instcomments','blocks','dmindex','adindex','albumgrants','aalbumgrants','announcements','broadcasts','pushtokens','archchunks','typing'];
for(const c of cols){try{const s=await db.collection(c).count().get();console.log('CNT|'+c+'|'+s.data().count);}catch(e){console.log('CNT|'+c+'|err');}}
const q=async(c,f,op,v)=>{try{const s=await db.collection(c).where(f,op,v).count().get();return s.data().count;}catch(e){return 'err';}};
console.log('CNT|profiles seen<25min|'+await q('profiles','seen','>',now-25*60000));
console.log('CNT|profiles joined<48h|'+await q('profiles','joined','>',now-48*3600000));
console.log('CNT|stories<24h|'+await q('stories','ts','>',now-24*3600000));
console.log('CNT|storylikes<24h|'+await q('storylikes','ts','>',now-24*3600000));
console.log('CNT|eventrsvp<45d|'+await q('eventrsvp','ts','>',now-45*86400000));
console.log('CNT|eventcomments<45d|'+await q('eventcomments','ts','>',now-45*86400000));
})();
