import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as logic from '../server/competition.js';
const docs=new Map();const clone=v=>v===undefined?undefined:structuredClone(v);const snapshot=p=>({data:()=>clone(docs.get(p))});
class Ref{constructor(path){this.path=path;}collection(name){return new Ref(this.path+'/'+name);}doc(id){return new Ref(this.path+'/'+id);}async get(){return snapshot(this.path);}}
const db={collection:n=>new Ref(n),async runTransaction(cb){const writes=[];const result=await cb({get:async r=>snapshot(r.path),set:(r,d)=>writes.push([r.path,clone(d)])});for(const [p,d] of writes)docs.set(p,d);return result;}};
const auth={verifyIdToken:async t=>{if(!['alice','bob','cara'].includes(t))throw Error('auth');return {uid:'uid_'+t,studentCode:t};}};
const base='artifacts/vocab-master-app/public/data/';for(const [code,cls] of [['alice','A'],['bob','A'],['cara','B']])docs.set('roster/'+code,{name:'Student '+code,className:cls,authUid:'uid_'+code,accountReady:true,accountScheme:'roster-code-v1'});
const now=new Date().toISOString(),day=logic.dateKey();docs.set(base+'vocab_sets/u1',{terms:[1,2,3,4,5].map(n=>({id:String(n),term:'word'+n}))});
for(const [id,code,score] of [['r1','alice',7],['r2','bob',9],['r3','cara',10]])docs.set(base+'vocab_results/'+id,{studentCode:code,setId:'u1',mode:'quiz',bestScore:score,bestTotal:10,lastAttemptAt:now});
let source=fs.readFileSync(new URL('../api/competition.js',import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace('export default async function handler','async function handler');
const service={initializeApp:()=>({}),getApps:()=>[{}],cert:x=>x,getAuth:()=>auth,getFirestore:()=>db,FieldValue:{serverTimestamp:()=>now},...logic};
const handler=new Function(...Object.keys(service),source+'\nreturn handler;')(...Object.values(service));
async function call(code,b){let status=200,data;const res={setHeader(){},status(n){status=n;return this;},json(d){data=d;return this;}};await handler({method:'POST',headers:{authorization:'Bearer '+code},body:{appId:'vocab-master-app',day,...b}},res);return {status,data};}
const submit=(code,resultId)=>call(code,{action:'submit',kind:'vocab_results',resultId});
assert.equal((await submit('alice','r2')).status,403);assert.equal((await submit('alice','r1')).data.bonus,0);const win=await submit('bob','r2');assert.equal(win.data.bonus,20);assert.equal(win.data.missionCoins,10);assert.equal((await submit('bob','r2')).data.bonus,0);assert.equal((await submit('cara','r3')).data.bonus,0);
const board=(await call('bob',{action:'board',id:'u1',mode:'quiz'})).data;assert.equal(board.rows.length,2);assert.equal(board.rows[0].me,true);assert.equal(board.rows[0].score,90);assert(!JSON.stringify(board).includes('uid_'));assert.equal((await call('cara',{action:'board',id:'u1',mode:'quiz'})).data.rows.length,1);
assert.equal((await call('bob',{action:'review',id:'u1',word:'not-in-pack'})).status,400);for(let i=1;i<=5;i++)await call('bob',{action:'review',id:'u1',word:String(i)});assert.equal((await call('bob',{action:'review',id:'u1',word:'5'})).data.missionCoins,0);assert.equal((await call('bob',{action:'missions'})).data.tasks[0].claimed,true);
assert.equal((await call('bob',{action:'flashcards',id:'u1'})).data.bonus,0);assert.equal((await call('bob',{action:'flashcards',id:'u1'})).data.missionCoins,0);docs.set(base+'vocab_results/r4',{studentCode:'bob',setId:'u1',mode:'spelling',bestScore:10,bestTotal:10,lastAttemptAt:now});assert.equal((await submit('bob','r4')).data.missionCoins,15);
const gifts=[...docs].filter(([k])=>k.includes('arcade_profiles/bob/teacher_gifts/'));assert.equal(gifts.length,4);assert.equal(gifts.reduce((sum,[,g])=>sum+g.amount,0),55);assert.equal((await call('unknown',{action:'missions'})).status,401);
console.log('PASS: actual API handler with mocked Firebase, ownership/class isolation, gift creation and replay, missions, invalid word, flashcard completion, no UID leakage. No live concurrency or Admin SDK test.');
