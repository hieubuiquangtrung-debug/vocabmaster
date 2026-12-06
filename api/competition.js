import {initializeApp,getApps,cert} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {hash,VOCAB_MODES,GRAMMAR_MODES,MODES,dateKey,weekKey,validId,scoreOf,rowsOf,rankOf,improve,emptyMission,advanceMission,missionView} from '../server/competition.js';
const APP_ID='vocab-master-app';
function services(){const app=getApps()[0]||initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}'))});return {db:getFirestore(app),auth:getAuth(app)};}
const nameOf=d=>String(d.name||'Bạn học').trim().split(/\s+/).slice(-2).join(' ').slice(0,60)||'Bạn học';
const sourceKinds=['vocab_results','vocab_test_results','grammar_results'];
function gift(tx,base,code,id,amount,reason){tx.set(base.collection('arcade_profiles').doc(code).collection('teacher_gifts').doc(id),{kind:'coins',amount,item:'',reason,teacherUid:'system-competition',createdAt:FieldValue.serverTimestamp(),redeemed:false});}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');if(req.method!=='POST')return res.status(405).json({error:'Chỉ hỗ trợ POST.'});
 try{
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;const {db,auth}=services();let token;try{token=await auth.verifyIdToken(String(req.headers.authorization||'').replace(/^Bearer /,''));}catch{return res.status(401).json({error:'Bạn hãy đăng nhập lại.'});}
  const code=token.studentCode;if(!validId(code)||b?.appId!==APP_ID)return res.status(403).json({error:'Bạn hãy đăng nhập lại.'});
  const roster=(await db.collection('roster').doc(code).get()).data();if(!roster||roster.authUid!==token.uid||roster.accountReady!==true||roster.accountScheme!=='roster-code-v1')return res.status(403).json({error:'Bạn hãy đăng nhập lại.'});
  const uid=token.uid,cls=String(roster.className||'').trim(),now=Date.now(),day=dateKey(now),week=weekKey(now),base=db.collection('artifacts').doc(APP_ID).collection('public').doc('data');
  const missionRef=base.collection('competition_missions').doc(hash(uid,day));
  const boardRef=(id,mode)=>base.collection('competition_boards').doc(hash(cls,week,id,mode));
  if(b.action==='missions'){const m=(await missionRef.get()).data()||emptyMission();return res.status(200).json({day,tasks:missionView(m)});}
  if(b.action==='board'){
   if(!validId(b.id)||!MODES.includes(b.mode))return res.status(400).json({error:'Chọn hoạt động hợp lệ.'});
   if(!cls)return res.status(200).json({week,rows:[],rank:null,score:null,unclassified:true});
   const e=(await boardRef(b.id,b.mode).get()).data()?.entries||{};return res.status(200).json({week,rows:rowsOf(e,uid),rank:rankOf(e,uid),score:e[uid]?.score??null});
  }
  if(b.day!==day)return res.status(400).json({error:'Nhiệm vụ đã sang ngày mới.'});
  let id,mode,score,activity,word;
  if(b.action==='submit'){
   if(!sourceKinds.includes(b.kind)||!validId(b.resultId))return res.status(400).json({error:'Kết quả không hợp lệ.'});
   const d=(await base.collection(b.kind).doc(b.resultId).get()).data();if(!d||d.studentCode!==code)return res.status(403).json({error:'Kết quả không hợp lệ.'});
   const at=Date.parse(d.lastAttemptAt||d.createdAt||d.timestamp||'');if(!Number.isFinite(at)||at>now+5*60000||dateKey(at)!==day)return res.status(400).json({error:'Kết quả không thuộc hôm nay.'});
   if(b.kind==='vocab_results'){id=d.setId;mode=d.mode;score=scoreOf(d.bestScore,d.bestTotal);if(!VOCAB_MODES.includes(mode))return res.status(400).json({error:'Hoạt động chưa hỗ trợ.'});}
   else if(b.kind==='vocab_test_results'){id=d.testId;mode='vocab-test';score=scoreOf(d.score,d.total);}
   else{id=d.packId;mode=d.mode||'grammar-practice';score=scoreOf(d.score,d.autoGradedTotal);if(!GRAMMAR_MODES.includes(mode))return res.status(400).json({error:'Hoạt động chưa hỗ trợ.'});}
   if(!validId(id)||score===null)return res.status(400).json({error:'Bài này chưa có điểm tự động.'});
   const contentKind=b.kind==='vocab_results'?'vocab_sets':b.kind==='vocab_test_results'?'vocab_tests':'grammar_packs';
   const content=(await base.collection(contentKind).doc(id).get()).data();
   if(!content||(contentKind==='grammar_packs'&&content.status!=='published')||(contentKind==='vocab_tests'&&content.enabled===false))return res.status(400).json({error:'Bài học không còn khả dụng.'});
   activity=hash(id,mode);
  }else if(b.action==='flashcards'){
   if(!validId(b.id))return res.status(400).json({error:'Bộ từ chưa hợp lệ.'});
   const set=(await base.collection('vocab_sets').doc(b.id).get()).data();
   if(!Array.isArray(set?.terms)||!set.terms.some(t=>String(t.term||'').trim()))return res.status(400).json({error:'Bộ từ chưa hợp lệ.'});
   id=b.id;mode='flashcards';score=100;activity=hash(id,mode);
  }else if(b.action==='review'){
   if(!validId(b.id)||typeof b.word!=='string'||b.word.length>600)return res.status(400).json({error:'Từ chưa hợp lệ.'});
   const set=(await base.collection('vocab_sets').doc(b.id).get()).data();const terms=Array.isArray(set?.terms)?set.terms:[];
   const keys=[...new Set(terms.filter(t=>String(t.term||'').trim()).map(t=>String(t.id||'').trim()||String(t.term).trim().toLocaleLowerCase('vi')))];
   if(!keys.includes(b.word))return res.status(400).json({error:'Từ chưa hợp lệ.'});
   id=b.id;mode='smart-review';word=hash(id,b.word);score=keys.length;
  }else return res.status(400).json({error:'Yêu cầu không hợp lệ.'});
  const ref=cls?boardRef(id,mode):null;const outcome=await db.runTransaction(async tx=>{
   const ms=await tx.get(missionRef);const board=ref?await tx.get(ref):null;const old=ms.data()||emptyMission();const {mission,awards}=advanceMission(old,activity,word);let bonus=0,rank=null;
   if(ref){const entries=board?.data()?.entries||{};let value=score,reviewWords;
    if(word){reviewWords=[...new Set([...(entries[uid]?.reviewWords||[]),word])];value=Math.min(100,Math.round(reviewWords.length/score*10000)/100);}
    // Flashcards and self-reported review are completion boards, not accuracy contests; no ranking bonus.
    const result=improve(entries,uid,nameOf(roster),value,now,mission.rankPaid||mode==='flashcards'||mode==='smart-review');rank=result.rank;bonus=result.bonus;
    if(result.entries!==entries){if(reviewWords&&result.entries[uid])result.entries[uid].reviewWords=reviewWords;tx.set(ref,{week,mode,entries:result.entries,updatedAt:FieldValue.serverTimestamp()});}
    if(bonus){mission.rankPaid=true;gift(tx,base,code,'rank_'+hash(uid,day),bonus,`BXH · Top ${rank}`);}
   }
   for(const a of awards)gift(tx,base,code,'mission_'+hash(uid,day,a.id),a.coins,'Nhiệm vụ · '+(a.id==='review'?'Ôn 5 từ':a.id==='one'?'Hoàn thành 1 bài':'Hoàn thành 3 bài'));
   tx.set(missionRef,{...mission,day,updatedAt:FieldValue.serverTimestamp()});return {rank,bonus,missionCoins:awards.reduce((s,a)=>s+a.coins,0),tasks:missionView(mission),day};
  });return res.status(200).json(outcome);
 }catch(error){console.error('Competition API failed',error?.code||error?.name||'unknown');return res.status(503).json({error:'Chưa tải được. Bạn hãy thử lại nhé.'});}
}
