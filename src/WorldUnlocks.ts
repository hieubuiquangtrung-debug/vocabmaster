export const levelFor=(xp:number)=>Math.floor(Math.sqrt(Math.max(0,xp)/50))+1;
export const MOTIONS=[{id:'idle',name:'Đứng thư giãn',icon:'🌿',price:0,level:1},{id:'wink',name:'Nháy mắt',icon:'😉',price:20,level:1},{id:'wave',name:'Vẫy tay',icon:'👋',price:35,level:3},{id:'jump',name:'Nhảy vui vẻ',icon:'🎉',price:50,level:5},{id:'dance',name:'Nhún nhảy',icon:'🎵',price:80,level:7}] as const;
export type Motion=typeof MOTIONS[number]['id'];
export const motionItem=(id:string)=>MOTIONS.find(m=>m.id===id);
export const motionOwned=(id:string,inv:string[]=[])=>id==='idle'||(!!motionItem(id)&&inv.includes('motion:'+id));
export function fashionLevel(id:string){if(id==='fairy_wings')return 15;if(id==='royal_crown')return 10;if(id==='hero_cape'||id.startsWith('magic_royal_crown_'))return 7;if(id==='star_headphones'||id==='teddy_hat'||id.startsWith('hero_hero_cape_'))return 5;return 1;}
export const rewardLevel=(id:string)=>id==='🏰'?10:id==='🎠'?7:id==='🪩'?5:id==='🛏️'?5:1;
export const unlockMilestones=[{level:3,label:'Động tác vẫy tay'},{level:5,label:'Nhảy vui vẻ, tai nghe sao, đồ nội thất đặc biệt'},{level:7,label:'Nhún nhảy, áo choàng anh hùng, đu quay'},{level:10,label:'Vương miện hoàng gia, lâu đài'},{level:15,label:'Cánh tiên'}];

