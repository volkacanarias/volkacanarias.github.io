const admin=require('firebase-admin');
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(); const now=Date.now(), D=86400000;
const Q={
 profiles_total:db.collection('profiles'),
 profiles_online25m:db.collection('profiles').where('seen','>',now-25*60000),
 profiles_joined48h:db.collection('profiles').where('joined','>',now-2*D),
 fires:db.collection('fires'),
 storylikes24h:db.collection('storylikes').where('ts','>',now-D),
 storycomments24h:db.collection('storycomments').where('ts','>',now-D),
 stories24h:db.collection('stories').where('ts','>',now-D),
 eventrsvp45d:db.collection('eventrsvp').where('ts','>',now-45*D),
 eventcomments45d:db.collection('eventcomments').where('ts','>',now-45*D),
 events:db.collection('events'),
 evimg:db.collection('evimg'),
 spots:db.collection('spots'),
 instcomments14d:db.collection('instcomments').where('ts','>',now-14*D),
 instlikes:db.collection('instlikes'),
 instantes:db.collection('instantes'),
 pushtokens:db.collection('pushtokens'),
 chat:db.collection('messages'),
};
(async()=>{ for(const k of Object.keys(Q)){ try{ const c=await Q[k].count().get(); console.log(k,c.data().count); }catch(e){ console.log(k,'ERR',String(e.message).slice(0,60)); } } })();
