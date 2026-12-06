export type GrammarMistake={key:string;pack:string;prompt:string;correctAnswer:string;acceptedAnswers:string[];studentAnswer:string;explanation:string;at:string;count:number;type:string;options:string[]};
export type GrammarSummary={key:string;name:string;correct:number;total:number;mistakes:number};
const text=(v:unknown)=>String(v??'').trim();
const norm=(v:string)=>v.trim().replace(/\s+/g,' ').toLowerCase();
export const matchesAnswer=(input:string,answers:string[])=>!!norm(input)&&answers.some(a=>norm(a)===norm(input));
/** Use latest graded observation per question. Do not count pending manual marking as incorrect. */
export function grammarMastery(rows:any[]){
 const latest=new Map<string,GrammarMistake&{correct:boolean;packId:string}>();const errors=new Map<string,number>();
 for(const r of rows){const packId=text(r.packId||r.packTitle);if(!packId)continue;for(const a of Array.isArray(r.answers)?r.answers:[]){
  if(a.isCorrect!==true&&a.isCorrect!==false)continue;const prompt=text(a.prompt),correctAnswer=text(a.correctAnswer);if(!prompt||!correctAnswer)continue;
  // Include prompt + answer in key: edited questions must not inherit unrelated mastery.
  const key=JSON.stringify([packId,text(a.questionId),prompt,correctAnswer]);const at=text(r.createdAt);if(a.isCorrect===false)errors.set(key,(errors.get(key)||0)+1);
  const old=latest.get(key);if(old&&old.at>at)continue;
  const acceptedAnswers=Array.isArray(a.acceptedAnswers)?a.acceptedAnswers.map(text).filter(Boolean):[];
  const options=Array.isArray(a.options)?a.options.map(text).filter(Boolean):[];
  latest.set(key,{key,packId,pack:text(r.packTitle)||'Grammar',prompt,correctAnswer,acceptedAnswers,studentAnswer:text(a.studentAnswer),explanation:text(a.explanation),at,count:0,correct:a.isCorrect,type:text(a.type),options});
 }}
 const summaries=new Map<string,GrammarSummary>();const mistakes:GrammarMistake[]=[];
 for(const row of latest.values()){const s=summaries.get(row.packId)||{key:row.packId,name:row.pack,correct:0,total:0,mistakes:0};s.total++;if(row.correct)s.correct++;else{s.mistakes++;mistakes.push({...row,count:errors.get(row.key)||1});}summaries.set(row.packId,s);}
 return {mistakes:mistakes.sort((a,b)=>b.at.localeCompare(a.at)),summaries:[...summaries.values()].sort((a,b)=>b.mistakes-a.mistakes||a.name.localeCompare(b.name))};
}
