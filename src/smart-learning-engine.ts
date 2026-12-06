/** Per-student learning evidence. Aggregate scores never determine individual word mastery. */
export type WordState={id:string;setId:string;term:string;meaning:string;example:string;level:0|1|2|3;dueAt:number;lastAt:number;reviews:number;correct:number;lastResult?:'remembered'|'missed';evidence?:'self'|'practice'};
export type StudyEvent={id:string;setId:string;setTitle:string;mode:string;score:number;total:number;at:number};
export type SmartData={words:Record<string,WordState>;events:StudyEvent[];reviewDays:Record<string,number>};
export const emptySmart=():SmartData=>({words:{},events:[],reviewDays:{}});
const key=(code:string)=>`vm_smart_learning_v1_${encodeURIComponent(code.trim())}`;
const safe=(v:unknown)=>String(v??'').trim();
export const wordKey=(setId:string,id:string)=>`${encodeURIComponent(setId)}::${encodeURIComponent(id)}`;
export const termKey=(setId:string,t:{id?:string;term:string})=>wordKey(setId,safe(t.id)||safe(t.term).toLocaleLowerCase('vi'));
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,v):0;
const integer=(v:unknown)=>Math.floor(num(v));
export function cleanSmart(value:unknown):SmartData{
 const d=emptySmart();if(!object(value))return d;
 if(object(value.words))for(const [k,w] of Object.entries(value.words)){
  if(!object(w)||typeof w.id!=='string'||typeof w.setId!=='string'||typeof w.term!=='string'||!w.term.trim()||k!==wordKey(w.setId,w.id))continue;
  const reviews=integer(w.reviews),level=Math.min(3,integer(w.level)) as WordState['level'];
  d.words[k]={id:w.id,setId:w.setId,term:w.term,meaning:safe(w.meaning),example:safe(w.example),level,dueAt:num(w.dueAt),lastAt:num(w.lastAt),reviews,correct:Math.min(reviews,integer(w.correct)),...(w.lastResult==='remembered'||w.lastResult==='missed'?{lastResult:w.lastResult}:{}),...(w.evidence==='self'||w.evidence==='practice'?{evidence:w.evidence}:{})};
 }
 if(Array.isArray(value.events))d.events=value.events.filter(e=>object(e)&&typeof e.id==='string'&&typeof e.setId==='string'&&num(e.total)>0).map(e=>({id:e.id,setId:e.setId,setTitle:safe(e.setTitle),mode:safe(e.mode),score:Math.min(num(e.score),num(e.total)),total:num(e.total),at:num(e.at)})).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).slice(0,300);
 if(object(value.reviewDays))for(const [day,n] of Object.entries(value.reviewDays))if(/^\d{4}-\d{2}-\d{2}$/.test(day))d.reviewDays[day]=integer(n);
 return d;
}
export function readSmart(code:string):SmartData {if(!code.trim())return emptySmart();try{return cleanSmart(JSON.parse(localStorage.getItem(key(code))||'null'));}catch{return emptySmart();}}
export function saveSmart(code:string,data:SmartData,remote=false){if(!code.trim())return;try{const payload=JSON.stringify(data);if(localStorage.getItem(key(code))===payload)return;localStorage.setItem(key(code),payload);window.dispatchEvent(new CustomEvent('vm-smart-learning-change',{detail:{studentCode:code,remote}}));}catch{/* storage may be blocked */}}
export function syncWords(code:string,sets:any[]):SmartData {const d=readSmart(code);if(!code.trim())return d;let changed=false;for(const set of sets||[]){for(const t of set.terms||[]){const term=safe(t.term);if(!term)continue;const id=safe(t.id)||term.toLocaleLowerCase('vi');const k=wordKey(safe(set.id),id);const old=d.words[k];if(!old){d.words[k]={id,setId:safe(set.id),term,meaning:safe(t.meaning),example:safe(t.example),level:0,dueAt:0,lastAt:0,reviews:0,correct:0};changed=true;}else if(old.term!==term||old.meaning!==safe(t.meaning)||old.example!==safe(t.example)){d.words[k]={...old,term,meaning:safe(t.meaning),example:safe(t.example)};changed=true;}}}if(changed)saveSmart(code,d);return d;}
export function rateWord(code:string,k:string,remembered:boolean,evidence:WordState['evidence']='self'):SmartData {const d=readSmart(code);const w=d.words[k];if(!w)return d;const level=(remembered?Math.min(3,w.level+1):0) as WordState['level'];const now=Math.max(Date.now(),w.lastAt+1);const delays=[0,1,3,7];d.words[k]={...w,level,reviews:w.reviews+1,correct:w.correct+(remembered?1:0),lastAt:now,dueAt:now+delays[level]*86400000,lastResult:remembered?'remembered':'missed',evidence};const day=new Date().toLocaleDateString('en-CA');d.reviewDays[day]=(d.reviewDays[day]||0)+1;saveSmart(code,d);return d;}
export function recordStudyOutcome(code:string,set:any,result:any){if(!code.trim()||!set?.id)return;const total=Number(result.total||0);if(!Number.isFinite(total)||total<=0)return;const d=readSmart(code);d.events=[{id:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`,setId:safe(set.id),setTitle:safe(set.title),mode:safe(result.mode),score:Math.min(total,Math.max(0,Number(result.score)||0)),total,at:Date.now()},...d.events].slice(0,300);saveSmart(code,d);}
export const needsPractice=(w:WordState)=>w.lastResult==='missed'||(w.reviews>0&&w.level===0);
export function dueWords(d:SmartData,setId=''){return Object.entries(d.words).filter(([,w])=>(!setId||w.setId===setId)&&w.dueAt<=Date.now()).sort((a,b)=>Number(needsPractice(b[1]))-Number(needsPractice(a[1]))||a[1].level-b[1].level||a[1].dueAt-b[1].dueAt);}
export function status(w:WordState){return needsPractice(w)?'Cần ôn lại':w.level===0?'Mới':w.level===1?'Đang học':w.level===2?'Khá nhớ':'Đã nhớ';}
/** Prioritize weaknesses, then due/unknown words. A normal full quiz still includes every word once. */
export function priorityOrder(code:string,setId:string,terms:{id?:string;term:string}[],now=Date.now()):number[]{const d=readSmart(code);const rank=(i:number)=>{const w=d.words[termKey(setId,terms[i])];return !w?1:needsPractice(w)?0:w.dueAt<=now?1:2;};return terms.map((_,i)=>i).sort((a,b)=>rank(a)-rank(b)||a-b);}
/** Sync only studied words, never the unstudied vocabulary catalog. */
export function cloudSmart(d:SmartData):SmartData{const words:Record<string,WordState>={};for(const k of Object.keys(d.words).sort())if(d.words[k].reviews>0)words[k]=d.words[k];return {words,events:[...d.events].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).slice(0,300),reviewDays:Object.fromEntries(Object.entries(d.reviewDays).sort(([a],[b])=>a.localeCompare(b)))};}
/** Convergent snapshot merge. Latest word evidence wins; do not add duplicated snapshots or balances. */
export function mergeSmart(a:SmartData,b:SmartData):SmartData{
 const words:Record<string,WordState>={};for(const k of [...new Set([...Object.keys(a.words),...Object.keys(b.words)])].sort()){
  const x=a.words[k],y=b.words[k];if(!x||!y){words[k]=x||y;continue;}
  const comparison=x.lastAt-y.lastAt||x.reviews-y.reviews||JSON.stringify(x).localeCompare(JSON.stringify(y));const latest=comparison>=0?x:y;
  // Concurrent offline reviews of the same word use the latest observation, not a sum of counters.
  words[k]=latest;
 }
 const events=new Map<string,StudyEvent>();for(const e of [...a.events,...b.events]){const old=events.get(e.id);if(!old||JSON.stringify(e)>JSON.stringify(old))events.set(e.id,e);}
 const reviewDays:Record<string,number>={};for(const day of [...new Set([...Object.keys(a.reviewDays),...Object.keys(b.reviewDays)])].sort())reviewDays[day]=Math.max(a.reviewDays[day]||0,b.reviewDays[day]||0);
 return {words,events:[...events.values()].sort((x,y)=>y.at-x.at||x.id.localeCompare(y.id)).slice(0,300),reviewDays};
}
