import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
export const credentialKey=code=>createHash('sha256').update(code).digest('hex');
export const validCode=code=>typeof code==='string'&&code.length>0&&code.length<=128&&!/[\/\u0000-\u001f]/.test(code)&&code!=='.'&&code!=='..';
export const validPin=pin=>typeof pin==='string'&&/^\d{8}$/.test(pin);
const pinHash=(pin,salt)=>scryptSync(pin,salt,32).toString('hex');
export function newCredentials(){const pin=String(randomInt(0,100000000)).padStart(8,'0'),salt=randomBytes(24).toString('hex');return {pin,record:{uid:'vm_student_'+randomBytes(24).toString('hex'),salt,hash:pinHash(pin,salt),failures:0,lockedUntil:0}};}
export function checkCredentials(record,pin,now){
 if(!record||!validPin(pin))return {ok:false,locked:false,patch:null};
 if(Number(record.lockedUntil||0)>now)return {ok:false,locked:true,patch:null};
 const actual=Buffer.from(pinHash(pin,record.salt),'hex'),expected=Buffer.from(record.hash,'hex');
 if(actual.length===expected.length&&timingSafeEqual(actual,expected))return {ok:true,locked:false,patch:{failures:0,lockedUntil:0}};
 const failures=Number(record.lockedUntil||0)>0?1:Number(record.failures||0)+1;
 return {ok:false,locked:failures>=5,patch:{failures,lockedUntil:failures>=5?now+15*60*1000:0}};
}
