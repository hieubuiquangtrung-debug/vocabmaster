import assert from 'node:assert/strict';
import {validCode,validPin,credentialKey,newCredentials,checkCredentials} from '../server/student-pin.js';
assert(validCode('5A1_NAM01'));assert(!validCode('x/y'));assert(!validCode('..'));assert(!validPin('123456'));assert(validPin('00000000'));
assert.equal(credentialKey('abc').length,64);assert.notEqual(credentialKey('abc'),credentialKey('ABC'));
const {pin,record}=newCredentials();assert(validPin(pin));assert(!('pin' in record));assert.notEqual(record.hash,pin);assert.notEqual(record.uid,newCredentials().record.uid);
let r={...record};const wrong=pin==='00000000'?'00000001':'00000000';let now=1000000;
for(let i=1;i<=5;i++){const check=checkCredentials(r,wrong,now);assert.equal(check.ok,false);assert.equal(check.locked,i===5);r={...r,...check.patch};assert.equal(r.failures,i);}
assert.equal(checkCredentials(r,pin,now).locked,true);assert.equal(checkCredentials(r,pin,now+15*60*1000).ok,true);assert.equal(checkCredentials(r,wrong,now+15*60*1000).patch.failures,1);
console.log('PASS: generated eight-digit PIN, hashed credentials, UID rotation, five attempts/15 minute lock, retry after expiry. No live Firebase transaction tested.');
