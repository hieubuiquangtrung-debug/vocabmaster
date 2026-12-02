import {createHmac,randomBytes} from 'node:crypto';
import {credentialKey,validCode} from './student-pin.js';
export {credentialKey,validCode};
export const SCHEME='roster-code-v1';
export const WINDOW_MS=15*60*1000;
export const MAX_FAILURES=20;
export function normalizeStudentCode(value){return typeof value==='string'?value.trim():'';}
export function rateKey(ip,secret){return createHmac('sha256',secret).update('vm-roster-login:'+ip).digest('hex');}
export function failureCount(data,now){return data&&Number.isSafeInteger(data.failures)&&data.failures>=0&&Number.isFinite(data.until)&&data.until>now?data.failures:0;}
export function nextFailure(data,now){return {failures:failureCount(data,now)+1,until:data?.until>now?data.until:now+WINDOW_MS};}
export function currentUid(roster,secret){return roster?.accountReady===true&&roster.accountScheme===SCHEME&&secret?.scheme===SCHEME&&secret.uid===roster.authUid&&typeof secret.uid==='string'&&/^vm_student_[a-f0-9]{48}$/.test(secret.uid)?secret.uid:null;}
export function newUid(){return 'vm_student_'+randomBytes(24).toString('hex');}

// Transaction used by the API; injected clock/stamp permit offline testing.
export async function resolveAccount(db,code,ip,rateSecret,now,stamp){
  const rate=db.collection('student_login_limits').doc(rateKey(ip,rateSecret));
  const roster=db.collection('roster').doc(code),secret=db.collection('student_credentials').doc(credentialKey(code));
  const candidate=newUid();
  return db.runTransaction(async tx=>{
   const limit=(await tx.get(rate)).data();
   if(failureCount(limit,now)>=MAX_FAILURES)return {locked:true};
   const [r,s]=await Promise.all([tx.get(roster),tx.get(secret)]);
   if(!r.exists){const next=nextFailure(limit,now);tx.set(rate,{...next,expiresAt:new Date(next.until)});return {invalid:true};}
   const d=r.data(),old=s.data();
   const existing=currentUid(d,old);
   if(existing)return {uid:existing};
   // First login rotates the old anonymous/PIN UID; all data stays at the original roster ID.
   if(old?.scheme==='login-code-v1'&&/^[a-f0-9]{64}$/.test(old.loginKey))tx.delete(db.collection('student_login_keys').doc(old.loginKey));
   tx.set(secret,{scheme:SCHEME,uid:candidate,issuedAt:stamp()});
   tx.update(roster,{authUid:candidate,accountReady:true,accountScheme:SCHEME,accountUpdatedAt:stamp()});
   return {uid:candidate};
  });
}
