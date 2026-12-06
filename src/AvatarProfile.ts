import {PET_CATALOG,LEGACY_FREE_PET_ACCESSORIES,FREE_PET_ACCESSORIES,petOwned,accessoryOwned,rewardLevel,PET_SHOP_ITEMS} from './WorldUnlocks.ts';
import { normalizeClothingColors } from './ClothingColor';
import type { ClothingColors } from './ClothingColor';
import { doc, getDoc, runTransaction, collection, getDocs, query, where, limit, serverTimestamp } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
export type Look={slots:Record<string,string>; hairColor:string; skin:string; eyes?:string; mouth?:string; brows?:string; clothingColors?:ClothingColors;motion?:string};
// Editors own different parts of the same look. A late cloud update must not cause
// character editing to wipe clothes, or dressing to wipe the character.
export function mergeLookForMode(saved:Look,edited:Look,mode:'avatar'|'fashion'|'wardrobe'):Look{
 if(mode==='avatar'){
  const slots={...saved.slots};delete slots.hair;if(edited.slots.hair)slots.hair=edited.slots.hair;
  return {...saved,slots,skin:edited.skin,hairColor:edited.hairColor,eyes:edited.eyes,brows:edited.brows,mouth:edited.mouth,motion:edited.motion};
 }
 const slots={...edited.slots};delete slots.hair;if(saved.slots.hair)slots.hair=saved.slots.hair;
 return {...saved,slots,clothingColors:edited.clothingColors};
}

export type RoomPosition={x:number;y:number};
export type CoinEntry={at:number;delta:number;label:string;balance:number};
export type OutfitPreset={name:string;look:Look};
export type Profile={petUnlockVersion?:1;avatar:string;accessory:string;pet:string;petName:string;xp:number;food:number;fed:number;awards:string[];claims:string[];coins?:number;inventory?:string[];room?:string;decorations?:string[];roomPositions?:Record<string,RoomPosition>;bonusCard?:boolean;updatedAt?:number;look?:Look;presets?:OutfitPreset[];coinHistory?:CoinEntry[]};
export const initial=():Profile=>({petUnlockVersion:1,avatar:'🦊',accessory:'✨',pet:'🐣',petName:'Buddy',xp:0,food:0,fed:0,awards:[],claims:[],coins:0,inventory:[],room:'🌿'});
export const defaultLook=():Look=>({slots:{hair:'side_swept',top:'lavender_tee',bottom:'cream_shorts'},hairColor:'brown',skin:'original'});
const key=(code:string)=>`vm_arcade_player_v1_${encodeURIComponent(code.trim())}`;
const journalKey=(code:string)=>key(code)+'_journal_v2';
export function migratePetUnlocks(p:Profile):Profile{
 if(p.petUnlockVersion===1)return p;
 const inventory=new Set(p.inventory||[]);
 if(PET_CATALOG.some(x=>x.pet===p.pet))inventory.add('pet:'+p.pet);
 for(const a of (p.accessory||'').split('|'))if(LEGACY_FREE_PET_ACCESSORIES.includes(a)&&!FREE_PET_ACCESSORIES.includes(a))inventory.add(a);
 return {...p,inventory:[...inventory],petUnlockVersion:1};
}
const clean=(v:unknown):Profile=>{const d=initial();if(!v||typeof v!=='object')return d;const p=v as Partial<Profile>;return migratePetUnlocks({...d,...p,petUnlockVersion:p.petUnlockVersion,xp:Math.max(0,Number(p.xp)||0),food:Math.max(0,Number(p.food)||0),fed:Math.max(0,Number(p.fed)||0),coins:Math.max(0,Number(p.coins)||0),inventory:Array.isArray(p.inventory)?p.inventory:[],claims:Array.isArray(p.claims)?p.claims:[],awards:Array.isArray(p.awards)?p.awards:[]});};
export function readProfile(code:string):Profile{try{return clean(JSON.parse(localStorage.getItem(key(code))||'null'))}catch{return initial()}}
export type PracticeRewardQuality={hintRate?:number;typedRate?:number;mistakeRate?:number};
const fraction=(n:unknown,fallback=0)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(1,n)):fallback;
// The score already discounts wrong/second attempts. Assistance only affects new policy 4 coins.
export function practiceCoins(percent:number,mode:string,completionOnly=false,quality?:PracticeRewardQuality):number{
 if(completionOnly)return 8;
 const accuracy=fraction(percent/100),hint=fraction(quality?.hintRate),mistakes=fraction(quality?.mistakeRate);
 const typing=mode==='spelling'||mode==='nomnom'?fraction(quality?.typedRate):0;
 const difficulty=mode==='spelling'?.8+.5*typing:mode==='arcade-builder'?.8:mode==='nomnom'?1+.3*typing:1;
 const points=4+14*accuracy+(accuracy===1&&hint===0&&mistakes===0?5:0);
 return Math.max(1,Math.round(points*difficulty*(1-.45*hint)*(1-.6*mistakes)));
}
type Action={type:'patch';patch:Partial<Profile>;lookMode?:'avatar'|'fashion'|'wardrobe';petPolicy?:1}|{type:'reward';claim:string;percent:number;policy?:2|3|4;completionOnly?:boolean;quality?:PracticeRewardQuality}|{type:'buy';item:string;price:number;room?:boolean;minLevel?:number;shopPolicy?:1}|{type:'feed'};
type Op={id:string;at:number;action:Action};type Journal={base:Profile;ops:Op[];synced:boolean};
function readJournal(code:string):Journal{try{const j=JSON.parse(localStorage.getItem(journalKey(code))||'null') as Journal|null;if(j&&Array.isArray(j.ops))return j}catch{/* legacy */}return {base:readProfile(code),ops:[],synced:false}}
function notify(code:string){window.dispatchEvent(new CustomEvent('vm-arcade-player-update',{detail:code}))}
function persist(code:string,p:Profile,j:Journal){localStorage.setItem(journalKey(code),JSON.stringify(j));localStorage.setItem(key(code),JSON.stringify(p));notify(code)}
export function normalizeRoomPositions(value:unknown,inventory:string[]):Record<string,RoomPosition>{const result:Record<string,RoomPosition>={};if(!value||typeof value!=='object')return result;for(const [id,pos] of Object.entries(value)){if(!inventory.includes(id)||!pos||typeof pos!=='object'||!Number.isFinite(pos.x)||!Number.isFinite(pos.y))continue;result[id]={x:Math.max(8,Math.min(92,pos.x)),y:Math.max(12,Math.min(88,pos.y))};}return result;}
function applyCore(p:Profile,a:Action):Profile|null{const inv=p.inventory||[];switch(a.type){case 'patch':{const {look,avatar,accessory,pet,petName,room,decorations,roomPositions,presets}=a.patch;const nextLook=look&&(a.lookMode?mergeLookForMode(p.look||defaultLook(),look,a.lookMode):look);return {...p,...(nextLook?{look:{...nextLook,clothingColors:normalizeClothingColors(nextLook.clothingColors)}}:{}),...(avatar!==undefined?{avatar}:{}),...(accessory!==undefined?{accessory}:{}),...(pet!==undefined?{pet}:{}),...(petName!==undefined?{petName}:{}),...(room!==undefined?{room}:{}),...(decorations!==undefined?{decorations}:{} ),...(Array.isArray(presets)?{presets:presets.slice(0,6).filter(x=>x&&typeof x.name==='string'&&x.look).map(x=>({name:x.name.slice(0,24),look:{...x.look,clothingColors:normalizeClothingColors(x.look.clothingColors)}}))}:{}),...(roomPositions!==undefined?{roomPositions:normalizeRoomPositions(roomPositions,inv)}:{})}}case 'feed':return p.food>0?{...p,food:p.food-1,fed:p.fed+1}:null;case 'buy':{if((a.minLevel!==undefined&&Math.floor(Math.sqrt(p.xp/50))+1<a.minLevel)||a.price<0||!Number.isInteger(a.price)|| (p.coins||0)<a.price ||(a.item==='🃏'?p.bonusCard:inv.includes(a.item)))return null;return {...p,coins:(p.coins||0)-a.price,...(a.item==='🃏'?{bonusCard:true}:{inventory:[...inv,a.item],...(a.room?{decorations:[...(p.decorations||[]),a.item]}:{})})}}case 'reward':{if(p.claims.includes(a.claim))return null;const percent=Math.max(0,Math.min(100,Number.isFinite(a.percent)?a.percent:0));const xp=p.xp+10+Math.round(percent/10)+(p.bonusCard?10:0);const awards=[...p.awards];for(const [ok,id] of [[xp>=50,'first50'],[xp>=200,'level3'],[!a.completionOnly&&percent===100,'perfect']] as const)if(ok&&!awards.includes(id))awards.push(id);return {...p,xp,food:p.food+1,coins:(p.coins||0)+(a.policy===4?practiceCoins(percent,a.claim.split(':').pop()||'',a.completionOnly,a.quality):(a.policy===2||a.policy===3)?(a.completionOnly?8:8+Math.round(percent/10)+(percent===100?5:0)):Math.max(1,Math.round(percent/20))),awards,bonusCard:false,claims:[...p.claims,a.claim].slice(-500)}}}}
export function applyAction(p:Profile,a:Action,at=0):Profile|null{
 p=migratePetUnlocks(p);
 if(a.type==='buy'&&a.shopPolicy===1){
  const catalog=PET_CATALOG.find(x=>x.id===a.item)||PET_SHOP_ITEMS.find(x=>x.id===a.item);
  if(Math.floor(Math.sqrt(p.xp/50))+1<rewardLevel(a.item)||(catalog&&catalog.price!==a.price))return null;
 }
 if(a.type==='patch'&&a.petPolicy===1){
  if(a.patch.pet!==undefined&&!petOwned(a.patch.pet,p.inventory))return null;
  if(a.patch.accessory!==undefined&&a.patch.accessory.split('|').some(id=>!accessoryOwned(id,p.inventory)))return null;
 }
 let next=applyCore(p,a);if(!next)return null;
 // Pending patches created on versions before 7.4.7 retain their original free selections.
 if(a.type==='patch'&&a.petPolicy!==1&&(a.patch.pet!==undefined||a.patch.accessory!==undefined))next=migratePetUnlocks({...next,petUnlockVersion:undefined});
 let label=a.type==='buy'?`Mua ${a.item.startsWith('motion:')?'động tác '+({'wink':'nháy mắt','wave':'vẫy tay','jump':'nhảy vui vẻ','dance':'nhún nhảy'}[a.item.slice(7)]||a.item):a.item}`:a.type==='reward'?'Hoàn thành hoạt động':'';
 if(a.type==='reward'&&(a.policy===3||a.policy===4)){
  const day=a.claim.split(':')[0];const count=p.claims.filter(c=>c.startsWith(day+':')).length;
  const oldLevel=Math.floor(Math.sqrt(p.xp/50))+1,newLevel=Math.floor(Math.sqrt(next.xp/50))+1;
  const daily=count===2?10:0;const level=Math.max(0,newLevel-oldLevel)*15;
  const achievements=next.awards.filter(id=>!p.awards.includes(id)).length*5;
  next.coins=(next.coins||0)+daily+level+achievements;
  label+=' · '+a.claim.split(':').pop()+(daily?' · Thưởng 3 bài +10':'')+(level?` · Lên cấp +${level}`:'')+(achievements?` · Thành tích +${achievements}`:'');
 }
 const delta=(next.coins||0)-(p.coins||0);if(delta)next.coinHistory=[...(Array.isArray(p.coinHistory)?p.coinHistory:[]),{at,delta,label,balance:next.coins||0}].slice(-100);
 return next;
}
export function applyTeacherGift(p:Profile,g:{kind:unknown;amount:unknown;item:unknown;reason:unknown},at:number):Profile{
 if(g.kind==='coins'&&typeof g.amount==='number'&&Number.isInteger(g.amount)&&g.amount>=1&&g.amount<=1000){const balance=(p.coins||0)+g.amount;return {...p,coins:balance,coinHistory:[...(p.coinHistory||[]),{at,delta:g.amount,label:/^(BXH|Nhiệm vụ) · /.test(String(g.reason||''))?String(g.reason):'Quà giáo viên · '+String(g.reason||''),balance}].slice(-100)}}
 if(g.kind==='fashion'&&typeof g.item==='string'&&g.item.startsWith('fashion:')&&!(p.inventory||[]).includes(g.item))return {...p,inventory:[...(p.inventory||[]),g.item]};return p;
}
export function changeProfile(code:string,action:Action):boolean{if(!code.trim())return false;if(action.type==='patch')action={...action,petPolicy:1};if(action.type==='buy'&&!action.item.startsWith('fashion:')&&!action.item.startsWith('motion:'))action={...action,shopPolicy:1};const p=readProfile(code);const at=Date.now();const next=applyAction(p,action,at);if(!next)return false;const j=readJournal(code);const op:Op={id:crypto.randomUUID(),at,action};try{persist(code,{...next,updatedAt:op.at},{...j,ops:[...j.ops,op]});return true}catch{return false}}
const notice=(code:string,message:string)=>window.dispatchEvent(new CustomEvent('vm-avatar-sync-notice',{detail:{code,message}}));
// Only a teacher-bound Firebase UID can sync. Never claim a roster record from an anonymous code login.
export async function syncProfile(db:Firestore,appId:string,code:string):Promise<void>{
 const uid=getAuth(db.app).currentUser?.uid;const studentCode=code.trim();if(!uid||!studentCode)throw Object.assign(new Error('Chưa xác thực'),{code:'permission-denied'});
 const roster=await getDoc(doc(db,'roster',studentCode));if(roster.data()?.authUid!==uid)throw Object.assign(new Error('Chưa liên kết UID'),{code:'permission-denied'});
 // Preserve a one-time local recovery copy before migration; never sum existing cloud and local balances.
 try{const k=key(code)+'_pre71_backup';const raw=localStorage.getItem(key(code));if(raw&&!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({profile:raw,journal:localStorage.getItem(journalKey(code)),at:Date.now()}));}catch{/* quota errors must not stop sync */}
 const ref=doc(db,'artifacts',appId,'public','data','arcade_profiles',studentCode);const j=readJournal(code);const ops=j.ops;const ids=new Set(ops.map(o=>o.id));
 const pending=await getDocs(query(collection(ref,'teacher_gifts'),where('redeemed','==',false),limit(25)));
 const result=await runTransaction(db,async tx=>{const snap=await tx.get(ref);const gifts=await Promise.all(pending.docs.map(d=>tx.get(d.ref)));const data=snap.data();let p=snap.exists()?clean(data?.profile):migratePetUnlocks(j.base);const applied=new Set<string>(Array.isArray(data?.appliedOps)?data.appliedOps:[]);const rejected:string[]=[];
 // Existing local-only legacy inventory is retained at first migration; remote balance wins if already present.
 if(snap.exists()&&!j.synced){p={...p,xp:Math.max(p.xp,j.base.xp),inventory:Array.from(new Set([...(p.inventory||[]),...(migratePetUnlocks(j.base).inventory||[])])),awards:Array.from(new Set([...p.awards,...j.base.awards])),claims:Array.from(new Set([...p.claims,...j.base.claims])).slice(-500)};}
 for(const op of ops){if(applied.has(op.id))continue;const next=applyAction(p,op.action,op.at);if(next)p={...next,updatedAt:op.at};else if(op.action.type==='buy'&&!p.inventory?.includes(op.action.item))rejected.push(op.action.item);applied.add(op.id);}
 const received=gifts.filter(g=>g.exists()&&g.data()?.redeemed===false);for(const g of received){const data=g.data()!;p=applyTeacherGift(p,{kind:data.kind,amount:data.amount,item:data.item,reason:data.reason},Date.now());tx.update(g.ref,{redeemed:true,redeemedAt:serverTimestamp()});}
 if(!snap.exists()||data?.profile?.petUnlockVersion!==1||data?.ownerUid!==uid||ops.length||!j.synced||received.length)tx.set(ref,{studentCode,ownerUid:uid,profile:JSON.parse(JSON.stringify(p)),appliedOps:Array.from(applied).slice(-1500),updatedAt:new Date().toISOString()});return {p,rejected,received:received.length};});
 const current=readJournal(code);const remaining=current.ops.filter(o=>!ids.has(o.id));let projected=result.p;for(const o of remaining){const next=applyAction(projected,o.action,o.at);if(next)projected={...next,updatedAt:o.at};}
 const nextJournal={base:result.p,ops:remaining,synced:true};const changed=JSON.stringify(projected)!==JSON.stringify(readProfile(code));localStorage.setItem(journalKey(code),JSON.stringify(nextJournal));localStorage.setItem(key(code),JSON.stringify(projected));if(changed)notify(code);if(result.received)notice(code,`Bạn vừa nhận ${result.received} phần thưởng!`);if(result.rejected.length)notice(code,'Một số giao dịch ngoại tuyến không đủ xu khi đồng bộ; vật phẩm chưa được mua.');
}
