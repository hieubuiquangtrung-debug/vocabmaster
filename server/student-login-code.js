import {createHash, randomBytes, randomInt} from 'node:crypto';
export {credentialKey,validCode} from './student-pin.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function normalizeLoginCode(value){
 if(typeof value!=='string'||value.length>64)return '';
 const code=value.toUpperCase().replace(/[\s-]/g,'');
 return code.length===12&&[...code].every(c=>alphabet.includes(c))?code:'';
}
export function loginKey(code){const normalized=normalizeLoginCode(code);if(!normalized)throw Error('Invalid login code');return createHash('sha256').update('vm-login-v1:'+normalized).digest('hex');}
export function newLoginCredentials(){
 const raw=Array.from({length:12},()=>alphabet[randomInt(alphabet.length)]).join('');
 const loginCode=raw.match(/.{4}/g).join('-');
 return {loginCode,record:{scheme:'login-code-v1',uid:'vm_student_'+randomBytes(24).toString('hex'),loginKey:loginKey(raw)}};
}
export function matchesLoginRecord(index,secret,roster,key){return !!(index&&secret&&roster&&secret.scheme==='login-code-v1'&&roster.accountReady===true&&roster.accountScheme==='login-code-v1'&&secret.loginKey===key&&secret.uid===index.uid&&roster.authUid===index.uid);}
