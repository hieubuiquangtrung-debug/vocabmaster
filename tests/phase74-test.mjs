import assert from 'node:assert/strict';
import fs from 'node:fs';
import {scoreOf,weekKey,dateKey,improve,rankOf,rowsOf,advanceMission,emptyMission,missionView,hash,MODES} from '../server/competition.js';
assert.equal(dateKey(Date.parse('2026-12-06T17:00:00Z')),'2026-12-07');
assert.equal(weekKey(Date.parse('2026-12-06T16:59:59Z')),'2026-11-30');
assert.equal(weekKey(Date.parse('2026-12-06T17:00:00Z')),'2026-12-07');
assert.equal(scoreOf(1.5,3),50);assert.equal(scoreOf(11,10),null);assert.equal(scoreOf(1,0),null);
assert.equal(MODES.length,16);assert.notEqual(hash('Class A','quiz'),hash('Class B','quiz'));
let e=improve({},'a','A',70,1,false);assert.equal(e.bonus,0);
e=improve(e.entries,'a','A',75,2,false);assert.equal(e.bonus,0); // solo improves
e=improve(e.entries,'b','B',60,3,false);assert.equal(e.bonus,0); // first submission
e=improve(e.entries,'b','B',75,4,false);assert.equal(e.bonus,0); // tie is not a pass
e=improve(e.entries,'b','B',80,5,false);assert.equal(e.bonus,20);assert.equal(e.rank,1);
e=improve(e.entries,'c','C',90,6,false);assert.equal(e.bonus,0); // first submission, even above peers
assert.equal(rankOf(e.entries,'b'),2);assert.equal(rankOf(e.entries,'a'),3);
assert.equal(improve(e.entries,'b','B',100,7,false).bonus,0); // already received on board
assert.equal(improve(e.entries,'a','A',95,7,true).bonus,0); // already received today
assert.equal(improve(e.entries,'a','A',60,7,false).entries,e.entries); // do not lower best
const below=improve(e.entries,'d','D',65,8,false);assert.equal(improve(below.entries,'d','D',70,9,false).bonus,0); // no peer passed
let many={};for(let i=0;i<25;i++)many=improve(many,'p'+i,'P'+i,100-i,i,true).entries;assert.equal(rowsOf(many,'p24').length,20);assert.equal(rankOf(many,'p24'),25);assert.equal(rowsOf(many,'p24').some(x=>x.me),false);assert(!('uid' in rowsOf(many,'p0')[0]));
let m=emptyMission();let total=0;for(const activity of ['u1quiz','u1quiz','u1spelling','u2quiz','u2quiz']){const r=advanceMission(m,activity);m=r.mission;total+=r.awards.reduce((a,x)=>a+x.coins,0);}assert.equal(total,25);for(const word of ['w1','w1','w2','w3','w4','w5','w6']){const r=advanceMission(m,undefined,word);m=r.mission;total+=r.awards.reduce((a,x)=>a+x.coins,0);}assert.equal(total,35);assert(missionView(m).every(x=>x.claimed));assert.equal(advanceMission(m,'new','new').awards.length,0);
const api=fs.readFileSync(new URL('../api/competition.js',import.meta.url),'utf8');assert(api.includes('verifyIdToken'));assert(api.includes('roster.authUid!==token.uid'));assert(api.includes('d.studentCode!==code'));assert(api.includes('db.runTransaction'));assert(api.includes('teacher_gifts'));assert(api.includes("'rank_'+hash(uid,day)"));
const app=fs.readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');assert(app.includes("submitCompetition(db, appId, studentCode, 'vocab_results', trackingId)"));assert(app.includes("'vocab_test_results', savedResult.id"));
console.log('PASS: 16 boards, weekly/day rollover (Vietnam), percentage, ties, top 20, personal rank, monotonic best, capped bonuses, mission dedup, class key, privacy projection and static integration.');
