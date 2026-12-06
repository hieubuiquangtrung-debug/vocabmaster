import {useFashionPrices} from './FashionPrices';
import {fashionLevel,rewardLevel,unlockMilestones,levelFor,PET_CATALOG,FREE_PETS,FREE_PET_ACCESSORIES,petOwned,accessoryOwned,rewardOrder} from './WorldUnlocks';
import { useEffect, useState, lazy, Suspense } from 'react';
import './arcade-rewards.css';
import './student-profile-bar.css';
import type { Firestore } from 'firebase/firestore';
import { pullArcadeProfile, pushArcadeProfile } from './ArcadeCloudSync';

import { AvatarArt, allowedLook } from './AvatarArt';
const AvatarStudio=lazy(()=>import('./AvatarStudio'));
import { changeProfile, readProfile as read } from './AvatarProfile';
import type { Profile, PracticeRewardQuality } from './AvatarProfile';
import {LessonCelebration, AvatarReaction, celebrateCompletion} from './LivingAvatar';
import {RewardsEconomy} from './RewardsEconomy';
import {RoomStudio, ROOM_ITEMS} from './RoomStudio';
import { PetArt, PETS, PET_SHOP_ITEMS, PET_ACCESSORY_NAMES, petAccessory, togglePetAccessory } from './PetArt';
export function awardPracticeXP(code:string,setId:string,mode:string,score:number,total:number,completionOnly=false,quality?:PracticeRewardQuality) {
 if(!code.trim() || (!completionOnly&&total<=0) || !Number.isFinite(score) || !Number.isFinite(total))return;
 const percent=completionOnly?0:Math.max(0,Math.min(100,Math.round(score/total*100)));
 const day=new Date().toLocaleDateString('en-CA');const before=read(code);const claim=`${day}:${setId}:${mode}`;
 const rewarded=changeProfile(code,{type:'reward',claim,percent,policy:4,completionOnly,...(quality?{quality}:{})});const after=read(code);
 celebrateCompletion({code,mode,percent:completionOnly?null:percent,rewarded,alreadyClaimed:before.claims.includes(claim),coins:rewarded?Math.max(0,(after.coins||0)-(before.coins||0)):0,xp:rewarded?Math.max(0,after.xp-before.xp):0});
}
const syncStates=new Map<string,{status:string;detail:string}>();
export function getStudentProfileSyncStatus(studentCode:string){return syncStates.get(studentCode)?.status||'connecting';}
const levelFromXP=(xp:number)=>Math.floor(Math.sqrt(xp/50))+1;
export function ArcadePlayerHub({studentCode,db,appId}:{studentCode:string;db?:Firestore;appId?:string}) {
 const prices=useFashionPrices(db,appId);
 const [profile,setProfile]=useState<Profile>(()=>read(studentCode));
 const [tab,setTab]=useState<'avatar'|'fashion'|'wardrobe'|'pet'|'shop'|'room'|'rewards'>('avatar');
 const [notice,setNotice]=useState('');
 const [shopFilter,setShopFilter]=useState('all');
 const [cloud,setCloud]=useState(()=>syncStates.get(studentCode)||{status:'connecting',detail:''});
 useEffect(()=>{const refresh=()=>setCloud(syncStates.get(studentCode)||{status:'connecting',detail:''});refresh();window.addEventListener('vm-avatar-cloud-status',refresh);return()=>window.removeEventListener('vm-avatar-cloud-status',refresh)},[studentCode]);

 useEffect(()=>{const refresh=()=>setProfile(read(studentCode));refresh();window.addEventListener('vm-arcade-player-update',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('vm-arcade-player-update',refresh);window.removeEventListener('storage',refresh);};},[studentCode]);

 const update=(change:Partial<Profile>)=>changeProfile(studentCode,{type:'patch',patch:change});
 useEffect(()=>{const listener=(e:Event)=>{const d=(e as CustomEvent<{code:string;message:string}>).detail;if(d?.code===studentCode)setNotice(d.message)};window.addEventListener('vm-avatar-sync-notice',listener);return()=>window.removeEventListener('vm-avatar-sync-notice',listener)},[studentCode]);
 const items=[...PET_SHOP_ITEMS.map(item=>({...item,kind:'accessory'})),...PET_CATALOG.map(item=>({...item,kind:'pet'})),{id:'🧸',price:8,name:'Gấu bông',kind:'room'},{id:'🎈',price:6,name:'Bóng bay',kind:'room'},{id:'🪴',price:9,name:'Chậu cây',kind:'room'},{id:'🛋️',price:15,name:'Ghế sofa',kind:'room'},{id:'🏰',price:25,name:'Lâu đài',kind:'room'},{id:'🎠',price:22,name:'Đu quay',kind:'room'},{id:'🌷',price:8,name:'Hoa tulip',kind:'room'},{id:'⛲',price:20,name:'Đài phun nước',kind:'room'},{id:'🍄',price:7,name:'Nấm thần kỳ',kind:'room'},{id:'🪩',price:15,name:'Quả cầu disco',kind:'room'},...ROOM_ITEMS.map(i=>({...i,kind:'room'})),{id:'🃏',price:8,name:'Thẻ +10 XP',kind:'bonus'}];
 const owned=profile.inventory||[];
 const wornAccessory=petAccessory(profile.accessory,owned);
 const petNames:Record<string,string>={'🐣':'Gà con','🐶':'Cún con','🐹':'Hamster','🐱':'Mèo con','🐰':'Thỏ nhỏ','🐈':'Mèo','🐇':'Thỏ trắng','🐥':'Gà vàng'};
 const petChoices=Array.from(new Set([...FREE_PETS,...[...PET_CATALOG].sort(rewardOrder).map(p=>p.pet),...PETS,profile.pet].filter(Boolean)));
 const petAccessories=['',...FREE_PET_ACCESSORIES,...[...PET_SHOP_ITEMS].sort(rewardOrder).map(a=>a.id)];
 const equipped=profile.decorations||(()=>{try{return JSON.parse(localStorage.getItem(`vm_arcade_equipped_${encodeURIComponent(studentCode.trim())}`)||'[]') as string[]}catch{return []}})();
 const buy=(id:string)=>{const item=items.find(i=>i.id===id);const current=read(studentCode);if(!item||levelFor(current.xp)<rewardLevel(id)||(current.coins||0)<item.price||current.inventory?.includes(id)||(id==='🃏'&&current.bonusCard))return;if(!window.confirm(`Mua ${item.name} với ${item.price} xu?`))return;if(changeProfile(studentCode,{type:'buy',item:id,price:item.price,minLevel:rewardLevel(id),room:item.kind==='room'}))setNotice('Đã mua vật phẩm!');else setNotice('Không thể mua vật phẩm.');};
 const level=levelFromXP(profile.xp);const nextXP=50*level*level;const prevXP=50*(level-1)*(level-1);const progress=Math.min(100,Math.round((profile.xp-prevXP)/(nextXP-prevXP)*100));
 const choiceLabel=(id:string,price:number,has:boolean)=>has?'✓ Đã sở hữu':level<rewardLevel(id)?`🔒 Lv. ${rewardLevel(id)} · ${price} xu`:(profile.coins||0)<price?`${price} xu · Chưa đủ xu`:`🪙 ${price} xu · Mua`;
 const shopHas=(item:typeof items[number])=>item.kind==='bonus'?!!profile.bonusCard:owned.includes(item.id);
 // Same compact collection order: owned first, then lowest coin price; level breaks price ties.
 const shopItems=items.filter(i=>shopFilter==='all'||i.kind===shopFilter).sort((a,b)=>Number(shopHas(b))-Number(shopHas(a))||a.price-b.price||rewardLevel(a.id)-rewardLevel(b.id)||a.name.localeCompare(b.name,'vi'));
 const decor=items.filter(i=>i.kind==='room').map(i=>i.id);
 return <section className="vm-player vm-player-v2" aria-label="Avatar, XP và thú cưng">
  <div className="vm-player-top"><div><span className="vm-player-eyebrow">✨ MY LITTLE ARCADE</span><h3>Thế giới nhỏ của bạn</h3><p>Tùy chỉnh nhân vật, sưu tập quà và chăm sóc thú cưng!</p></div><div className="vm-player-level"><b>⭐ Level {level}</b><small>{profile.xp} XP · 🪙 {profile.coins||0} xu</small><div className="vm-player-meter"><span style={{width:`${progress}%`}}/></div><small>Còn {nextXP-profile.xp} XP để lên cấp</small><small className="vm-next-unlock">{unlockMilestones.find(m=>m.level>level)?`🔓 Level ${unlockMilestones.find(m=>m.level>level)?.level}: ${unlockMilestones.find(m=>m.level>level)?.label}`:'✨ Đã mở tất cả mốc cấp độ'}</small></div></div>
  <p className="vm-avatar-sync-note" role="status">{cloud.status==='synced'?'✓ Đã lưu':cloud.status==='denied'?'Chưa đồng bộ. Bạn có thể thử lại.':cloud.status==='offline'?'Đang ngoại tuyến':cloud.status==='error'?'Chưa đồng bộ. Bạn có thể thử lại.':'↻ Đang kiểm tra đồng bộ…'}</p>
  {(cloud.status==='denied'||cloud.status==='error')&&<button type="button" onClick={()=>window.dispatchEvent(new Event('vm-avatar-retry-sync'))}>Thử đồng bộ lại</button>}

  <div className="vm-player-tabs vm-player-main-tabs" role="tablist" aria-label="Khu vực Arcade">{([{id:'avatar',label:'🎨 Tạo nhân vật'},{id:'fashion',label:'👕 Fashion Shop'},{id:'wardrobe',label:'🧥 Tủ đồ'},{id:'pet',label:'🐾 My Pet'},{id:'room',label:'🏡 My Pet World'},{id:'shop',label:'🎁 Rewards Shop'},{id:'rewards',label:'⭐ Thành tích & Xu'}] as const).map(t=><button key={t.id} role="tab" aria-selected={tab===t.id} type="button" className={tab===t.id?'selected':''} onClick={()=>{setTab(t.id);setNotice('');if(t.id==='shop')setShopFilter('all')}}>{t.label}</button>)}</div>
  {(tab==='avatar'||tab==='fashion'||tab==='wardrobe')&&<Suspense fallback={<p>✨ Đang mở tủ đồ…</p>}><AvatarStudio key={`${studentCode}:${tab}`} profile={profile} prices={prices} mode={tab} onSave={look=>changeProfile(studentCode,{type:'patch',patch:{look},lookMode:tab})} onPresets={presets=>update({presets})} onBuy={item=>changeProfile(studentCode,{type:'buy',item:'fashion:'+item.id,price:item.price,minLevel:fashionLevel(item.id)})} onMotionBuy={(id,price,minLevel)=>changeProfile(studentCode,{type:'buy',item:'motion:'+id,price,minLevel})}/></Suspense>}
  {tab==='pet'&&<div className="vm-world-grid vm-pet-world-compact">
   <div className="vm-world-stage pet-stage"><PetArt pet={profile.pet} accessory={wornAccessory} className="vm-pet-stage-art" animate/><h4>{profile.petName||'Buddy'}</h4><label className="vm-player-name">Tên thú cưng<input maxLength={18} value={profile.petName} onChange={e=>update({petName:e.target.value})}/></label><p>🥕 Thức ăn: {profile.food} · Đã cho ăn: {profile.fed}</p><button className="vm-primary-action" type="button" disabled={profile.food<1} onClick={()=>{if(changeProfile(studentCode,{type:'feed'}))setNotice('Yummy! Thú cưng vui lắm! 💖')}}>🥕 Cho ăn</button></div>
   <div className="vm-world-controls"><div className="vm-pet-section-head"><h4>Chọn thú cưng</h4><small>↕ Cuộn để xem thêm</small></div><p>8 bạn nhỏ miễn phí · Mở khóa thêm bằng level và xu.</p><div className="vm-pet-grid vm-pet-catalog" role="region" aria-label="Danh sách thú cưng" tabIndex={0}>{petChoices.map(x=>{
    const item=PET_CATALOG.find(i=>i.pet===x);const has=petOwned(x,owned)||profile.pet===x;const selected=profile.pet===x;const locked=!has&&!!item&&level<item.level;
    return <button key={x} type="button" aria-label={`${item?.name||petNames[x]||x} · ${selected?'Đang chọn':has?'Đã sở hữu':item?choiceLabel(item.id,item.price,false):'Chưa mở khóa'}`} aria-pressed={selected} className={`${selected?'selected':''} ${locked?'locked':''}`} disabled={!has&&(!item||locked||(profile.coins||0)<item.price)} onClick={()=>has?update({pet:x}):item&&buy(item.id)}><PetArt pet={x}/><small>{item?.name||petNames[x]||'Thú cưng'}{selected?' ✓':''}</small><small className="vm-pet-cost">{has?(item?'Đã sở hữu':'Miễn phí'):item?choiceLabel(item.id,item.price,false):'Chưa mở khóa'}</small></button>
   })}</div>
   
   <div className="vm-pet-section-head"><h4>Phụ kiện của Pet</h4><button type="button" className="vm-secondary-action" onClick={()=>{setShopFilter('accessory');setTab('shop')}}>🎁 Mua thêm</button></div><p>Chạm để đeo hoặc tháo · Cuộn để xem thêm.</p>
   <div className="vm-pet-accessories" role="region" aria-label="Danh sách phụ kiện thú cưng" tabIndex={0}>{petAccessories.map(a=>{
    const has=accessoryOwned(a,owned);const item=PET_SHOP_ITEMS.find(i=>i.id===a);const selected=a?wornAccessory.split('|').includes(a):!wornAccessory;const locked=!has&&!!item&&level<item.level;
    return <button key={a} type="button" aria-pressed={selected} className={`${selected?'selected':''} ${locked?'locked':''}`} disabled={!has&&(!item||locked||(profile.coins||0)<item.price)} onClick={()=>has?update({accessory:togglePetAccessory(wornAccessory,a)}):item&&buy(item.id)}><PetArt pet={profile.pet} accessory={a}/><small>{PET_ACCESSORY_NAMES[a]}{selected?' ✓':''}</small><small className="vm-pet-cost">{has?(item?'Đã sở hữu':'Miễn phí'):item?choiceLabel(item.id,item.price,false):''}</small></button>
   })}</div><p>Hoàn thành bài học và Flashcards để nhận XP, xu và thức ăn.</p><button type="button" className="vm-secondary-action" onClick={()=>setTab('room')}>🏡 Đến Pet World →</button></div></div>}
  {tab==='shop'&&<div className="vm-shop-panel"><div className="vm-shop-heading"><div><h4>🎁 Rewards Shop</h4><p>Đồ đã sở hữu trước · Giá xu tăng dần, rồi đến level mở khóa.</p></div><strong>🪙 {profile.coins||0} xu · Lv. {level}</strong></div>
   <div className="vm-shop-filters" aria-label="Loại vật phẩm">{[['all','Tất cả'],['pet','🐾 Thú cưng'],['accessory','🎀 Phụ kiện'],['room','🏡 Pet World'],['bonus','🃏 Thưởng XP']].map(([id,label])=><button type="button" key={id} aria-pressed={shopFilter===id} onClick={()=>setShopFilter(id)}>{label}</button>)}</div>
   <div key={shopFilter} className="vm-shop-grid vm-shop-compact" role="region" aria-label="Vật phẩm Rewards Shop" tabIndex={0}>{shopItems.map(item=>{
    const l=rewardLevel(item.id);const has=shopHas(item);const locked=!has&&level<l;const isPet=item.kind==='pet';
    const kind=isPet?'Thú cưng':item.kind==='accessory'?'Phụ kiện Pet':item.kind==='bonus'?'Thưởng XP':'Pet World';
    const canEquip=has&&(isPet||item.kind==='accessory');
    return <div className={`vm-shop-item ${locked?'locked':''} ${has?'owned':''}`} key={item.id}>
     <span className="vm-shop-emoji" aria-hidden="true">{isPet?item.id.slice(4):item.id}</span>
     <strong title={item.name}>{item.name}</strong>
     <small className="vm-shop-kind">{kind}</small>
     <small className="vm-shop-price">🪙 {item.price} · Lv. {l}</small>
     {canEquip?<button type="button" onClick={()=>{update(isPet?{pet:item.id.slice(4)}:{accessory:togglePetAccessory(wornAccessory,item.id)});setTab('pet')}}>{isPet?'✓ Chọn Pet':'✓ Đeo cho Pet'}</button>:<button type="button" disabled={has||(profile.coins||0)<item.price||locked} onClick={()=>buy(item.id)}>{has?(item.kind==='bonus'?'✓ Đang kích hoạt':'✓ Đã sở hữu'):locked?`🔒 Level ${l}`:(profile.coins||0)<item.price?'Chưa đủ xu':'Mua'}</button>}
    </div>
   })}</div><small className="vm-shop-scroll-note">↕ Cuộn để xem tất cả {shopItems.length} vật phẩm</small></div>}
  {tab==='rewards'&&<RewardsEconomy profile={profile} prices={prices}/>}
  {tab==='room'&&<RoomStudio profile={profile} items={items.filter(i=>decor.includes(i.id))} equipped={equipped.filter(x=>owned.includes(x)&&decor.includes(x))} onPatch={update} onShop={()=>{setShopFilter('room');setTab('shop')}} onFeed={()=>{if(changeProfile(studentCode,{type:'feed'}))setNotice('Yummy! Thú cưng vui lắm! 💖')}}/>}
  {notice&&<p role="status" className="vm-player-hint vm-player-notice">{notice}</p>}<div className="vm-player-badges">{profile.bonusCard&&<strong>🃏 +10 XP đang kích hoạt</strong>}<strong>🏅 Huy hiệu</strong><span className={profile.awards.includes('first50')?'earned':''}>🌟 50 XP</span><span className={profile.awards.includes('level3')?'earned':''}>🚀 200 XP</span><span className={profile.awards.includes('perfect')?'earned':''}>💯 Perfect Score</span></div>

 </section>;
}

/** Always-visible companion; owns the single cloud synchronization listener for the student. */
export function ArcadeCompanion({studentCode,db,appId,visible=false,embedded=false,studentName='',subtitle=''}:{studentCode:string;db?:Firestore;appId?:string;visible?:boolean;embedded?:boolean;studentName?:string;subtitle?:string}) {
 const [profile,setProfile]=useState<Profile>(()=>read(studentCode));
 const [status,setStatus]=useState<'connecting'|'synced'|'offline'|'denied'|'error'>('connecting');
 const [detail,setDetail]=useState('');
 useEffect(()=>{if(!db||!appId)return;syncStates.set(studentCode,{status,detail});window.dispatchEvent(new Event('vm-avatar-cloud-status'))},[db,appId,studentCode,status,detail]);
 useEffect(()=>{const refresh=()=>setProfile(read(studentCode));refresh();window.addEventListener('vm-arcade-player-update',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('vm-arcade-player-update',refresh);window.removeEventListener('storage',refresh)}},[studentCode]);
 useEffect(()=>{
  if(!db||!appId||!studentCode.trim())return;
  let disposed=false;let busy=false;let dirty=false;let retryTimer:ReturnType<typeof setTimeout>|undefined;let failures=0;let blocked=false;
  const sync=async(initial=false)=>{
   if(busy){dirty=true;return;}busy=true;
   try {
    if(!navigator.onLine){setStatus('offline');return;}
    setStatus('connecting');
    if(initial)await pullArcadeProfile(db,appId,studentCode);
    else await pushArcadeProfile(db,appId,studentCode);
    if(!disposed){if(retryTimer)clearTimeout(retryTimer);retryTimer=undefined;failures=0;setStatus('synced');setDetail('');}
   }catch(e:unknown){
    if(disposed)return;
    const code=typeof e==='object'&&e!==null&&'code'in e?String((e as {code:unknown}).code):'';
    const denied=code.includes('permission-denied')||code.includes('unauthenticated');
    blocked=denied;setStatus(denied?'denied':navigator.onLine?'error':'offline');
    setDetail(denied?'Phiên tài khoản không hợp lệ hoặc thiếu quyền Firebase. Dữ liệu đang lưu trên thiết bị.':code||'Không thể đồng bộ lúc này');
    if(!denied){failures++;const delay=Math.min(60000,3000*2**Math.min(failures,4));retryTimer=setTimeout(()=>{if(!disposed)void sync()},delay);}
   }finally{busy=false;if(dirty&&!disposed){dirty=false;void sync();}}
  };
  const onUpdate=()=>{if(!disposed&&!blocked)void sync()};
  const onOnline=()=>{blocked=false;if(retryTimer)clearTimeout(retryTimer);void sync(true)};
  const onOffline=()=>setStatus('offline');
  window.addEventListener('vm-arcade-player-update',onUpdate);
  window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);window.addEventListener('vm-avatar-retry-sync',onOnline);
  void sync(true);
  const poll=setInterval(()=>{if(!disposed&&!blocked&&!retryTimer&&!busy&&navigator.onLine&&document.visibilityState==='visible')void sync()},45000);
  return()=>{disposed=true;clearInterval(poll);if(retryTimer)clearTimeout(retryTimer);window.removeEventListener('vm-arcade-player-update',onUpdate);window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);window.removeEventListener('vm-avatar-retry-sync',onOnline)};
 },[db,appId,studentCode]);
 if(!visible)return <LessonCelebration studentCode={studentCode}/>;
 if(embedded){const level=levelFromXP(profile.xp);const start=50*(level-1)**2;const target=50*level**2;const progress=Math.max(0,Math.min(100,(profile.xp-start)/(target-start)*100));return <div className="vm-profile-bar"><div className="vm-profile-identity"><div className="vm-profile-avatar" aria-hidden="true"><AvatarReaction studentCode={studentCode}/></div><div className="vm-profile-copy"><strong>{studentName}</strong><small>{subtitle}</small></div></div><div className="vm-profile-stats"><span className="vm-profile-pet" title={profile.petName}><PetArt pet={profile.pet} accessory={petAccessory(profile.accessory,profile.inventory)}/></span><span className="vm-profile-level">⭐ Level {level}</span><span className="vm-profile-coins">🪙 {profile.coins||0}</span><div className="vm-profile-xp"><small>{profile.xp-start}/{target-start} XP</small><div role="progressbar" aria-label="Tiến độ lên cấp" aria-valuenow={Math.round(progress)}><span style={{width:`${progress}%`}}/></div></div><span className="vm-profile-active">✨ Đang học</span></div></div>;}

 return <div className="vm-companion-wrap" style={{position:"static",display:"flex",justifyContent:"flex-end",pointerEvents:"none",marginBottom:8}}><div className="vm-companion" style={{cursor:"default"}} aria-label="Nhân vật đồng hành"><AvatarArt small look={allowedLook(profile.look,profile.inventory)}/><span className="vm-companion-pet"><PetArt pet={profile.pet} accessory={petAccessory(profile.accessory,profile.inventory)}/></span><span className="vm-companion-caption">⭐ {levelFromXP(profile.xp)} · 🪙 {profile.coins||0}</span></div><span className={`vm-companion-sync ${status}`} title={detail} aria-label={detail||'Trạng thái đồng bộ'}>{status==='synced'?'☁️':status==='connecting'?'↻':status==='offline'?'📴':status==='denied'?'🔒':'⚠️'}</span>{status==='denied'&&<small className="vm-companion-sync-help" title={detail}>Firebase cần cấp quyền</small>}</div>;
}
