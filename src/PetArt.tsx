import type { CSSProperties } from 'react';
import './pet-studio.css';

// The original pet and avatar collections are now one shared pet catalogue.
export const PETS = ['🐣','🐶','🐹','🐲','🐈','🐇','🦔','🐢','🦜','🐠','🦦','🐥','🦕','🐿️','🦊','🐱','🐰','🐻','🐼','🐸','🐧','🦄','🦁','🐯','🐨','🐵','🦉','🐺','🐙','🦋','🐝','🦖','🐬','🦝'];
export const FREE_PET_ACCESSORIES = ['✨','🎀','👑','🧢','🌈','⭐'];
export const PET_SHOP_ITEMS = [{id:'🎩',price:12,name:'Mũ thời trang'},{id:'🕶️',price:10,name:'Kính mát'},{id:'💎',price:20,name:'Kim cương'},{id:'🪄',price:18,name:'Đũa phép'}];
export const PET_ACCESSORY_NAMES: Record<string,string> = {'':'Không đeo','✨':'Lấp lánh','🎀':'Nơ','👑':'Vương miện','🧢':'Mũ lưỡi trai','🌈':'Huy hiệu cầu vồng','⭐':'Huy hiệu sao','🎩':'Mũ thời trang','🕶️':'Kính mát','💎':'Huy hiệu kim cương','🪄':'Đũa phép'};
export function availablePetAccessories(inventory: string[] = []) {return ['',...FREE_PET_ACCESSORIES,...PET_SHOP_ITEMS.filter(item=>inventory.includes(item.id)).map(item=>item.id)];}
export const accessoryGroup=(a:string)=>['🎩','👑','🧢'].includes(a)?'hat':a==='🕶️'?'eyes':a==='🎀'?'bow':'badge';
export function petAccessory(accessory: string, inventory: string[] = []) {const allowed=availablePetAccessories(inventory);const groups=new Map<string,string>();for(const a of (accessory||'').split('|'))if(a&&allowed.includes(a))groups.set(accessoryGroup(a),a);return [...groups.values()].join('|');}
export function togglePetAccessory(current:string,item:string){if(!item)return '';const values=current.split('|').filter(Boolean);return values.includes(item)?values.filter(a=>a!==item).join('|'):[...values.filter(a=>accessoryGroup(a)!==accessoryGroup(item)),item].join('|');}
// Coordinates are normalized to the emoji's 100 × 100 box. Emoji silhouettes vary by platform.
type Fit = {head: [number,number]; eyes: [number,number]; badge: [number,number]; scale?:number; angle?:number};
const face: Fit={head:[50,22],eyes:[50,46],badge:[72,70]};
const bird: Fit={head:[50,25],eyes:[50,45],badge:[61,70],scale:.78};
const left: Fit={head:[28,30],eyes:[29,44],badge:[55,68],scale:.68,angle:-8};
const right: Fit={head:[72,29],eyes:[72,43],badge:[49,68],scale:.68,angle:8};
const fits: Record<string,Fit> = {
 '🐣':{head:[51,30],eyes:[51,47],badge:[60,69],scale:.72},'🐥':bird,'🐹':face,'🐶':face,'🐲':{...face,head:[52,27]},'🐈':left,'🐇':{head:[33,24],eyes:[27,34],badge:[59,70],scale:.56,angle:-28},'🦔':{...left,head:[27,43],eyes:[25,54]},'🐢':{...left,head:[22,46],eyes:[22,56]},'🦜':{...left,head:[37,23],eyes:[37,35]},'🐠':{...left,head:[27,40],eyes:[26,50]},'🦦':{...right,head:[72,30]},'🦕':{...left,head:[22,23],eyes:[22,34]},'🐿️':{...left,head:[29,32]},'🦊':{...face,head:[50,28]},'🐱':face,'🐰':{...face,head:[50,43],eyes:[50,59]},'🐻':face,'🐼':face,'🐸':{...face,head:[50,27],eyes:[50,38]},'🐧':{...bird,head:[50,24]},'🦄':{...left,head:[41,25],eyes:[35,43]},'🦁':face,'🐯':face,'🐨':face,'🐵':face,'🦉':bird,'🐺':face,'🐙':{head:[50,23],eyes:[50,43],badge:[65,66],scale:.8},'🦋':{head:[50,34],eyes:[50,43],badge:[50,55],scale:.5},'🐝':{...left,head:[32,35],eyes:[31,45]},'🦖':{...right,head:[69,22],eyes:[69,35]},'🐬':{...left,head:[28,30],eyes:[28,43]},'🦝':face
};
export function PetArt({pet,accessory='',size,className='',animate=false,style}: {pet:string;accessory?:string;size?:string;className?:string;animate?:boolean;style?:CSSProperties}) {
 const f=fits[pet]||face;return <span className={`vm-pet-art ${animate?'vm-pet-animated':''} ${className}`} style={{...style,...(size?{fontSize:size}:{})}} role="img" aria-label={`${pet} ${accessory}`}><span className="vm-pet-base" aria-hidden="true">{pet}</span>{accessory.split('|').filter(Boolean).map(a=><PetOverlay key={a} accessory={a} f={f}/>)}</span>;
}
function PetOverlay({accessory,f}:{accessory:string;f:Fit}){const head= ['🎩','👑','🧢','🎀'].includes(accessory);const glasses=accessory==='🕶️';const point=head?f.head:glasses?f.eyes:f.badge;const scale=(f.scale||1)*(glasses&&f.angle? .85:1);const side=!!f.angle;const angle=head?(f.angle||0):glasses?(f.angle||0)/2:0;
 return <svg className="vm-pet-overlay" viewBox="0 0 100 100" aria-hidden="true"><g transform={`translate(${point[0]} ${point[1]}) rotate(${angle}) scale(${scale})`}>
   {accessory==='🎩'?<g stroke="#333047" strokeWidth="1.2" strokeLinejoin="round"><path d="M-15 1 L-12 -23 Q0 -26 12 -23 L15 1Z" fill="#40374f"/><path d="M-14 -5 H14 V1 H-14Z" fill="#b19ce1"/><ellipse cx="0" cy="2" rx="23" ry="5" fill="#51415e"/></g>:
   accessory==='👑'?<g stroke="#c68d32" strokeWidth="1.4" strokeLinejoin="round"><path d="M-22 -15 L-14 7 H14 L22 -15 L8 -6 L0 -21 L-8 -6Z" fill="#ffd76d"/><path d="M-14 3 H14" stroke="#fff1ac" strokeWidth="3"/><circle cy="-6" r="4" fill="#ee8bb5"/></g>:
   accessory==='🧢'?<g transform={side&&angle<0?'scale(-1 1)':undefined} stroke="#4772ae" strokeWidth="1.2"><path d="M-22 2 Q-24 -20 0 -21 Q23 -20 22 2Z" fill="#6d9bdd"/><path d="M0 -20 Q-10 -15 -10 2" fill="none"/><path d="M-23 1 Q-5 -3 23 0 Q33 5 24 8 Q6 4 -22 7Z" fill="#496eae"/></g>:
   accessory==='🎀'?<g transform="translate(13 4)" stroke="#c46f98" strokeWidth="1.1"><path d="M0 0 Q-21 -17 -20 -2 L-19 10 Q-14 15 0 5 Q18 16 20 9 L20 -4 Q18 -15 0 0Z" fill="#f2a0c6"/><rect x="-4" y="-3" width="8" height="12" rx="3" fill="#f7c1db"/></g>:
   glasses&&side?<g fill="#414355" fillOpacity=".9" stroke="#242735" strokeWidth="2.5"><rect x="-13" y="-8" width="25" height="17" rx="5"/><path d={f.angle!<0?"M12 -3 L24 -7":"M-13 -3 L-24 -7"} fill="none" strokeLinecap="round"/><path d="M-9 -4 L-3 -4" stroke="#d1d8eb" strokeWidth="2"/></g>:glasses?<g fill="#414355" fillOpacity=".82" stroke="#242735" strokeWidth="2.4"><rect x="-23" y="-7" width="20" height="15" rx="5"/><rect x="3" y="-7" width="20" height="15" rx="5"/><path d="M-3 -2 Q0 -5 3 -2 M-23 -3 L-27 -6 M23 -3 L27 -6" fill="none"/><path d="M-19 -3 L-12 -3 M7 -3 L14 -3" stroke="#d1d8eb" strokeWidth="1.5" strokeLinecap="round"/></g>:
   accessory==='⭐'||accessory==='✨'?<g stroke="#ca9636" strokeWidth="1.2"><path d="M0 -12 L4 -4 L13 -3 L6 3 L8 12 L0 7 L-8 12 L-6 3 L-13 -3 L-4 -4Z" fill="#ffe18a"/>{accessory==='✨'&&<path d="M12 -15 L15 -10 L20 -7 L15 -4 L12 1 L9 -4 L4 -7 L9 -10Z" fill="#fff0bd"/>}</g>:
   accessory==='🌈'?<g fill="none" strokeLinecap="round" transform="translate(0 4)"><path d="M-12 3 A12 12 0 0 1 12 3" stroke="#ed939b" strokeWidth="5"/><path d="M-8 3 A8 8 0 0 1 8 3" stroke="#f7cc77" strokeWidth="4"/><path d="M-4 3 A4 4 0 0 1 4 3" stroke="#8ccdbd" strokeWidth="4"/></g>:
   accessory==='💎'?<g stroke="#5d98c5" strokeWidth="1.2"><path d="M-10 -7 H10 L15 0 L0 15 L-15 0Z" fill="#a9e1f9"/><path d="M-10 -7 L0 15 L10 -7 M-15 0 H15" fill="none" stroke="#e4faff"/></g>:
   accessory==='🪄'?<g transform="rotate(35)"><path d="M0 -9 V18" stroke="#8062a9" strokeWidth="4" strokeLinecap="round"/><path d="M0 -19 L3 -12 L10 -11 L5 -6 L6 1 L0 -3 L-6 1 L-5 -6 L-10 -11 L-3 -12Z" fill="#ffd77c" stroke="#d1a045" strokeWidth="1"/></g>:null}
  </g></svg>;
}
