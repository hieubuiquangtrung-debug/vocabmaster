import { normalizeClothingColors } from './ClothingColor';
import type { ClothingColors } from './ClothingColor';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
export type Look={slots:Record<string,string>; hairColor:string; skin:string; eyes?:string; mouth?:string; brows?:string; clothingColors?:ClothingColors};
export type Profile={avatar:string;accessory:string;pet:string;petName:string;xp:number;food:number;fed:number;awards:string[];claims:string[];coins?:number;inventory?:string[];room?:string;decorations?:string[];bonusCard?:boolean;updatedAt?:number;look?:Look};
export const initial=():Profile=>({avatar:'🦊',accessory:'✨',pet:'🐣',petName:'Buddy',xp:0,food:0,fed:0,awards:[],claims:[],coins:0,inventory:[],room:'🌿'});
export const defaultLook=():Look=>({slots:{hair:'side_swept',top:'lavender_tee',bottom:'cream_shorts'},hairColor:'brown',skin:'original'});
const key=(code:string)=>`vm_arcade_player_v1_${encodeURIComponent(code.trim())}`;
const journalKey=(code:string)=>key(code)+'_journal_v2';
const clean=(v:unknown):Profile=>{const d=initial();if(!v||typeof v!=='object')return d;const p=v as Partial<Profile>;return {...d,...p,xp:Math.max(0,Number(p.xp)||0),food:Math.max(0,Number(p.food)||0),fed:Math.max(0,Number(p.fed)||0),coins:Math.max(0,Number(p.coins)||0),inventory:Array.isArray(p.inventory)?p.inventory:[],claims:Array.isArray(p.claims)?p.claims:[],awards:Array.isArray(p.awards)?p.awards:[]}};
export function readProfile(code:string):Profile{try{return clean(JSON.parse(localStorage.getItem(key(code))||'null'))}catch{return initial()}}
type Action={type:'patch';patch:Partial<Profile>}|{type:'reward';claim:string;percent:number}|{type:'buy';item:string;price:number;room?:boolean}|{type:'feed'};
type Op={id:string;at:number;action:Action};type Journal={base:Profile;ops:Op[];synced:boolean};
function readJournal(code:string):Journal{try{const j=JSON.parse(localStorage.getItem(journalKey(code))||'null') as Journal|null;if(j&&Array.isArray(j.ops))return j}catch{/* legacy */}return {base:readProfile(code),ops:[],synced:false}}
function notify(code:string){window.dispatchEvent(new CustomEvent('vm-arcade-player-update',{detail:code}))}
function persist(code:string,p:Profile,j:Journal){localStorage.setItem(journalKey(code),JSON.stringify(j));localStorage.setItem(key(code),JSON.stringify(p));notify(code)}
export function applyAction(p:Profile,a:Action):Profile|null{const inv=p.inventory||[];switch(a.type){case 'patch':{const {look,avatar,accessory,pet,petName,room,decorations}=a.patch;return {...p,...(look?{look:{...look,clothingColors:normalizeClothingColors(look.clothingColors)}}:{}),...(avatar!==undefined?{avatar}:{}),...(accessory!==undefined?{accessory}:{}),...(pet!==undefined?{pet}:{}),...(petName!==undefined?{petName}:{}),...(room!==undefined?{room}:{}),...(decorations!==undefined?{decorations}:{} )}}case 'feed':return p.food>0?{...p,food:p.food-1,fed:p.fed+1}:null;case 'buy':{if(a.price<0||!Number.isInteger(a.price)|| (p.coins||0)<a.price ||(a.item==='🃏'?p.bonusCard:inv.includes(a.item)))return null;return {...p,coins:(p.coins||0)-a.price,...(a.item==='🃏'?{bonusCard:true}:{inventory:[...inv,a.item],...(a.room?{decorations:[...(p.decorations||[]),a.item]}:{})})}}case 'reward':{if(p.claims.includes(a.claim))return null;const xp=p.xp+10+Math.round(a.percent/10)+(p.bonusCard?10:0);const awards=[...p.awards];for(const [ok,id] of [[xp>=50,'first50'],[xp>=200,'level3'],[a.percent===100,'perfect']] as const)if(ok&&!awards.includes(id))awards.push(id);return {...p,xp,food:p.food+1,coins:(p.coins||0)+Math.max(1,Math.round(a.percent/20)),awards,bonusCard:false,claims:[...p.claims,a.claim].slice(-500)}}}}
export function changeProfile(code:string,action:Action):boolean{if(!code.trim())return false;const p=readProfile(code);const next=applyAction(p,action);if(!next)return false;const j=readJournal(code);const op:Op={id:crypto.randomUUID(),at:Date.now(),action};try{persist(code,{...next,updatedAt:op.at},{...j,ops:[...j.ops,op]});return true}catch{return false}}
const notice=(code:string,message:string)=>window.dispatchEvent(new CustomEvent('vm-avatar-sync-notice',{detail:{code,message}}));
// Only a teacher-bound Firebase UID can sync. Never claim a roster record from an anonymous code login.
export async function syncProfile(db:Firestore,appId:string,code:string):Promise<void>{
 const uid=getAuth(db.app).currentUser?.uid;const studentCode=code.trim();if(!uid||!studentCode)throw Object.assign(new Error('Chưa xác thực'),{code:'permission-denied'});
 const roster=await getDoc(doc(db,'roster',studentCode));if(roster.data()?.authUid!==uid)throw Object.assign(new Error('Chưa liên kết UID'),{code:'permission-denied'});
 const ref=doc(db,'artifacts',appId,'public','data','arcade_profiles',studentCode);const j=readJournal(code);const ops=j.ops;const ids=new Set(ops.map(o=>o.id));
 const result=await runTransaction(db,async tx=>{const snap=await tx.get(ref);const data=snap.data();let p=snap.exists()?clean(data?.profile):j.base;const applied=new Set<string>(Array.isArray(data?.appliedOps)?data.appliedOps:[]);const rejected:string[]=[];
 // Existing local-only legacy inventory is retained at first migration; remote balance wins if already present.
 if(snap.exists()&&!j.synced){p={...p,xp:Math.max(p.xp,j.base.xp),inventory:Array.from(new Set([...(p.inventory||[]),...(j.base.inventory||[])])),awards:Array.from(new Set([...p.awards,...j.base.awards])),claims:Array.from(new Set([...p.claims,...j.base.claims])).slice(-500)};}
 for(const op of ops){if(applied.has(op.id))continue;const next=applyAction(p,op.action);if(next)p={...next,updatedAt:op.at};else if(op.action.type==='buy'&&!p.inventory?.includes(op.action.item))rejected.push(op.action.item);applied.add(op.id);}
 if(!snap.exists()||ops.length||!j.synced)tx.set(ref,{studentCode,ownerUid:uid,profile:p,appliedOps:Array.from(applied).slice(-1500),updatedAt:new Date().toISOString()});return {p,rejected};});
 const current=readJournal(code);const remaining=current.ops.filter(o=>!ids.has(o.id));let projected=result.p;for(const o of remaining){const next=applyAction(projected,o.action);if(next)projected={...next,updatedAt:o.at};}
 const nextJournal={base:result.p,ops:remaining,synced:true};const changed=JSON.stringify(projected)!==JSON.stringify(readProfile(code));localStorage.setItem(journalKey(code),JSON.stringify(nextJournal));localStorage.setItem(key(code),JSON.stringify(projected));if(changed)notify(code);if(result.rejected.length)notice(code,'Một số giao dịch ngoại tuyến không đủ xu khi đồng bộ; vật phẩm chưa được mua.');
}
