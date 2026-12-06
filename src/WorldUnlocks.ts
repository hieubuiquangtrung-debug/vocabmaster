export const levelFor=(xp:number)=>Math.floor(Math.sqrt(Math.max(0,xp)/50))+1;
export const MOTIONS=[{id:'idle',name:'Đứng thư giãn',icon:'🌿',price:0,level:1},{id:'wink',name:'Nháy mắt',icon:'😉',price:20,level:1},{id:'wave',name:'Vẫy tay',icon:'👋',price:35,level:3},{id:'jump',name:'Nhảy vui vẻ',icon:'🎉',price:50,level:5},{id:'dance',name:'Nhún nhảy',icon:'🎵',price:80,level:7}] as const;
export type Motion=typeof MOTIONS[number]['id'];
export const motionItem=(id:string)=>MOTIONS.find(m=>m.id===id);
export const motionOwned=(id:string,inv:string[]=[])=>id==='idle'||(!!motionItem(id)&&inv.includes('motion:'+id));
export function fashionLevel(id:string){if(id==='fairy_wings')return 15;if(id==='royal_crown')return 10;if(id==='hero_cape'||id.startsWith('magic_royal_crown_'))return 7;if(id==='star_headphones'||id==='teddy_hat'||id.startsWith('hero_hero_cape_'))return 5;return 1;}
// One catalogue for shop, pet selection, inventory and level roadmap.
export const FREE_PETS=['🐣','🐶','🐹','🐱','🐰','🐈','🐇','🐥'];
export const PET_CATALOG=[
 {pet:'🐢',name:'Rùa nhỏ',price:18,level:3},{pet:'🐠',name:'Cá nhỏ',price:20,level:3},{pet:'🦔',name:'Nhím',price:24,level:3},{pet:'🐿️',name:'Sóc',price:26,level:3},
 {pet:'🦊',name:'Cáo',price:30,level:4},{pet:'🐸',name:'Ếch',price:28,level:4},{pet:'🦜',name:'Vẹt',price:32,level:4},{pet:'🐧',name:'Chim cánh cụt',price:35,level:4},
 {pet:'🐻',name:'Gấu',price:42,level:5},{pet:'🐼',name:'Gấu trúc',price:48,level:5},{pet:'🐨',name:'Koala',price:45,level:5},{pet:'🐵',name:'Khỉ',price:40,level:5},{pet:'🦝',name:'Gấu mèo',price:44,level:5},
 {pet:'🦦',name:'Rái cá',price:60,level:7},{pet:'🦉',name:'Cú mèo',price:65,level:7},{pet:'🦋',name:'Bướm',price:55,level:7},{pet:'🐝',name:'Ong',price:52,level:7},
 {pet:'🦁',name:'Sư tử',price:80,level:10},{pet:'🐯',name:'Hổ',price:85,level:10},{pet:'🐺',name:'Sói',price:78,level:10},{pet:'🐙',name:'Bạch tuộc',price:75,level:10},
 {pet:'🐬',name:'Cá heo',price:100,level:12},{pet:'🦕',name:'Khủng long nhỏ',price:110,level:12},{pet:'🦖',name:'Khủng long T-Rex',price:115,level:12},
 {pet:'🐲',name:'Rồng',price:150,level:15},{pet:'🦄',name:'Kỳ lân',price:160,level:15}
].map(p=>({...p,id:'pet:'+p.pet}));
export const FREE_PET_ACCESSORIES=['✨','🎀'];
export const LEGACY_FREE_PET_ACCESSORIES=['✨','🎀','👑','🧢','🌈','⭐'];
export const PET_SHOP_ITEMS=[
 {id:'🧢',price:15,name:'Mũ lưỡi trai',level:3},{id:'⭐',price:18,name:'Huy hiệu sao',level:4},{id:'🌈',price:25,name:'Huy hiệu cầu vồng',level:5},
 {id:'🕶️',price:10,name:'Kính mát',level:3},{id:'🎩',price:12,name:'Mũ thời trang',level:4},{id:'🪄',price:18,name:'Đũa phép',level:7},
 {id:'💎',price:20,name:'Kim cương',level:10},{id:'👑',price:45,name:'Vương miện',level:12}
];
const ROOM_LEVELS:Record<string,number>={'🪴':3,'🛋️':4,'🍄':3,'🪩':5,'🪑':4,'🖼️':3,'💡':4,'🧶':3,'🧺':4,'🕰️':5,'📚':7,'🛏️':5,'🎠':7,'⛲':10,'🪟':12,'🏰':15};
export const rewardLevel=(id:string)=>PET_CATALOG.find(p=>p.id===id)?.level??PET_SHOP_ITEMS.find(p=>p.id===id)?.level??ROOM_LEVELS[id]??1;
export const petOwned=(pet:string,inventory:string[]=[])=>FREE_PETS.includes(pet)||inventory.includes('pet:'+pet);
export const accessoryOwned=(id:string,inventory:string[]=[])=>!id||FREE_PET_ACCESSORIES.includes(id)||PET_SHOP_ITEMS.some(p=>p.id===id&&inventory.includes(id));
export const rewardOrder=(a:{id:string;price:number},b:{id:string;price:number})=>rewardLevel(a.id)-rewardLevel(b.id)||a.price-b.price||a.id.localeCompare(b.id);
export const unlockMilestones=[{level:3,label:'Vẫy tay, pet rùa, kính mát, trang trí'},{level:4,label:'Pet cáo, mũ thời trang, sofa'},{level:5,label:'Nhảy vui vẻ, gấu trúc, giường êm'},{level:7,label:'Nhún nhảy, rái cá, đũa phép, đu quay'},{level:10,label:'Sư tử, hổ, kim cương, đài phun nước'},{level:12,label:'Cá heo, khủng long, vương miện Pet'},{level:15,label:'Rồng, kỳ lân, lâu đài, cánh tiên'}];
