import {createHash} from 'node:crypto';
export const hash=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const VOCAB_MODES=['flashcards','quiz','matching','spelling','treasure-hunt','word-cafe','nomnom','arcade-builder','arcade-fishing','arcade-memory','arcade-runner'];
export const GRAMMAR_MODES=['grammar-practice','grammar-arcade-detective','grammar-arcade-battle'];
export const MODES=[...VOCAB_MODES,...GRAMMAR_MODES,'vocab-test','smart-review'];
export const dateKey=(now=Date.now())=>new Date(now+7*3600000).toISOString().slice(0,10);
export function weekKey(now=Date.now()){const day=dateKey(now);const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
export const validId=v=>typeof v==='string'&&v.length>0&&v.length<=300&&!v.includes('/')&&v!=='.'&&v!=='..';
export function scoreOf(score,total){return typeof score==='number'&&typeof total==='number'&&Number.isFinite(score)&&Number.isFinite(total)&&total>0&&total<=100000&&score>=0&&score<=total?Math.round(score/total*10000)/100:null;}
export function sorted(entries){return Object.entries(entries||{}).sort((a,b)=>b[1].score-a[1].score||a[1].at-b[1].at||a[0].localeCompare(b[0]));}
export function rankOf(entries,uid){const e=entries[uid];return e?1+Object.values(entries).filter(v=>v.score>e.score).length:null;}
export function rowsOf(entries,uid,limit=20){return sorted(entries).slice(0,limit).map(([id,e])=>({name:e.name,score:e.score,rank:rankOf(entries,id),me:id===uid}));}
export function improve(entries,uid,name,score,now,rankPaid){const previous=entries[uid];if(previous&&previous.score>=score)return {entries,bonus:0,rank:rankOf(entries,uid)};if(!previous&&Object.keys(entries).length>=300)return {entries,bonus:0,rank:null};const next={...entries,[uid]:{name,score,at:now,rewarded:!!previous?.rewarded}};const rank=rankOf(next,uid);// A first submission establishes a baseline; only a later strict pass of a real peer earns coins.
const overtook=!!previous&&Object.entries(entries).some(([id,e])=>id!==uid&&e.score>=previous.score&&e.score<score);const bonus=!rankPaid&&!previous?.rewarded&&overtook&&rank<=20?(rank===1?20:rank<=3?15:rank<=10?10:5):0;if(bonus)next[uid].rewarded=true;return {entries:next,bonus,rank};}
export const emptyMission=()=>({activities:[],words:[],claimed:[],rankPaid:false});
export const TASKS=[{id:'review',target:5,coins:10},{id:'one',target:1,coins:10},{id:'three',target:3,coins:15}];
export function advanceMission(old,activity,word){const m={...emptyMission(),...old,activities:[...new Set(old?.activities||[])].slice(0,3),words:[...new Set(old?.words||[])].slice(0,5),claimed:[...new Set(old?.claimed||[])]};if(activity&&m.activities.length<3&&!m.activities.includes(activity))m.activities.push(activity);if(word&&m.words.length<5&&!m.words.includes(word))m.words.push(word);const awards=TASKS.filter(t=>!m.claimed.includes(t.id)&&(t.id==='review'?m.words.length:m.activities.length)>=t.target);m.claimed.push(...awards.map(t=>t.id));return {mission:m,awards};}
export function missionView(m){return TASKS.map(t=>({...t,progress:Math.min(t.target,t.id==='review'?(m.words||[]).length:(m.activities||[]).length),claimed:(m.claimed||[]).includes(t.id)}));}
