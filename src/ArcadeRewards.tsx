import { useEffect, useState } from 'react';
import './arcade-rewards.css';
import './student-profile-bar.css';
import type { Firestore } from 'firebase/firestore';
import { pullArcadeProfile, pushArcadeProfile } from './ArcadeCloudSync';

import AvatarStudio, { AvatarArt, allowedLook } from './AvatarStudio';
import { changeProfile, readProfile as read } from './AvatarProfile';
import type { Profile } from './AvatarProfile';
import { PetArt, PETS, PET_SHOP_ITEMS, PET_ACCESSORY_NAMES, availablePetAccessories, petAccessory } from './PetArt';
export function awardPracticeXP(code:string,setId:string,mode:string,score:number,total:number) {
 if(!code.trim() || total<=0 || !Number.isFinite(score) || !Number.isFinite(total))return;
 const percent=Math.max(0,Math.min(100,Math.round(score/total*100)));
 const day=new Date().toLocaleDateString('en-CA');changeProfile(code,{type:'reward',claim:`${day}:${setId}:${mode}`,percent});
}
const syncStates=new Map<string,{status:string;detail:string}>();
const levelFromXP=(xp:number)=>Math.floor(Math.sqrt(xp/50))+1;
export function ArcadePlayerHub({studentCode,authUid}:{studentCode:string;authUid?:string}) {
 const [profile,setProfile]=useState<Profile>(()=>read(studentCode));
 const [tab,setTab]=useState<'avatar'|'fashion'|'wardrobe'|'pet'|'shop'|'room'>('avatar');
 const [notice,setNotice]=useState('');
 const [cloud,setCloud]=useState(()=>syncStates.get(studentCode)||{status:'connecting',detail:''});
 useEffect(()=>{const refresh=()=>setCloud(syncStates.get(studentCode)||{status:'connecting',detail:''});refresh();window.addEventListener('vm-avatar-cloud-status',refresh);return()=>window.removeEventListener('vm-avatar-cloud-status',refresh)},[studentCode]);

 useEffect(()=>{const refresh=()=>setProfile(read(studentCode));refresh();window.addEventListener('vm-arcade-player-update',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('vm-arcade-player-update',refresh);window.removeEventListener('storage',refresh);};},[studentCode]);

 const update=(change:Partial<Profile>)=>changeProfile(studentCode,{type:'patch',patch:change});
 useEffect(()=>{const listener=(e:Event)=>{const d=(e as CustomEvent<{code:string;message:string}>).detail;if(d?.code===studentCode)setNotice(d.message)};window.addEventListener('vm-avatar-sync-notice',listener);return()=>window.removeEventListener('vm-avatar-sync-notice',listener)},[studentCode]);
 const items=[...PET_SHOP_ITEMS.map(item=>({...item,kind:'pet'})),{id:'🧸',price:8,name:'Gấu bông',kind:'room'},{id:'🎈',price:6,name:'Bóng bay',kind:'room'},{id:'🪴',price:9,name:'Chậu cây',kind:'room'},{id:'🛋️',price:15,name:'Ghế sofa',kind:'room'},{id:'🏰',price:25,name:'Lâu đài',kind:'room'},{id:'🎠',price:22,name:'Đu quay',kind:'room'},{id:'🌷',price:8,name:'Hoa tulip',kind:'room'},{id:'⛲',price:20,name:'Đài phun nước',kind:'room'},{id:'🍄',price:7,name:'Nấm thần kỳ',kind:'room'},{id:'🪩',price:15,name:'Quả cầu disco',kind:'room'},{id:'🃏',price:8,name:'Thẻ +10 XP',kind:'bonus'}];
 const owned=profile.inventory||[];
 const wornAccessory=petAccessory(profile.accessory,owned);
 const petChoices=Array.from(new Set([...PETS,profile.pet,profile.avatar].filter(Boolean)));
 const petAccessories=availablePetAccessories(owned);
 const equipped=profile.decorations||(()=>{try{return JSON.parse(localStorage.getItem(`vm_arcade_equipped_${encodeURIComponent(studentCode.trim())}`)||'[]') as string[]}catch{return []}})();
 const buy=(id:string,price:number)=>{if(!window.confirm(`Mua vật phẩm với ${price} xu?`))return;if(changeProfile(studentCode,{type:'buy',item:id,price,room:items.some(i=>i.id===id&&i.kind==='room')}))setNotice('Đã mua vật phẩm!');else setNotice('Không thể mua vật phẩm.');};
 const level=levelFromXP(profile.xp);const nextXP=50*level*level;const prevXP=50*(level-1)*(level-1);const progress=Math.min(100,Math.round((profile.xp-prevXP)/(nextXP-prevXP)*100));
 const decor=items.filter(i=>i.kind==='room').map(i=>i.id);
 const toggleDecor=(id:string)=>update({decorations:equipped.includes(id)?equipped.filter(x=>x!==id):[...equipped,id]});
 const scenes:Record<string,{label:string,cls:string}>={'🌿':{label:'Khu vườn',cls:'garden'},'🌸':{label:'Vườn hoa',cls:'flowers'},'🌊':{label:'Bãi biển',cls:'beach'},'🌙':{label:'Đêm sao',cls:'night'}};
 return <section className="vm-player vm-player-v2" aria-label="Avatar, XP và thú cưng">
  <div className="vm-player-top"><div><span className="vm-player-eyebrow">✨ MY LITTLE ARCADE</span><h3>Thế giới nhỏ của bạn</h3><p>Tùy chỉnh nhân vật, sưu tập quà và chăm sóc thú cưng!</p></div><div className="vm-player-level"><b>⭐ Level {level}</b><small>{profile.xp} XP · 🪙 {profile.coins||0} xu</small><div className="vm-player-meter"><span style={{width:`${progress}%`}}/></div><small>Còn {nextXP-profile.xp} XP để lên cấp</small></div></div>
  <p className="vm-avatar-sync-note" role="status">{cloud.status==='synced'?'☁️ Đã đồng bộ Firebase':cloud.status==='denied'?'🔒 Chỉ lưu trên thiết bị — chưa liên kết tài khoản Firebase.':cloud.status==='offline'?'📴 Ngoại tuyến — lưu trên thiết bị':cloud.status==='error'?'⚠️ Chưa đồng bộ, dữ liệu vẫn lưu trên máy':'↻ Đang kiểm tra đồng bộ…'}</p>
  {cloud.status==='denied'&&authUid&&<details className="vm-avatar-sync-note"><summary>Thông tin liên kết cho giáo viên</summary><p>Firebase UID: <code style={{overflowWrap:'anywhere'}}>{authUid}</code></p><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(authUid);setNotice('Đã sao chép UID.')}catch{setNotice('Không sao chép được; hãy chọn UID thủ công.')}}}>Sao chép UID</button> · <button type="button" onClick={()=>window.dispatchEvent(new Event('vm-avatar-retry-sync'))}>Thử đồng bộ lại</button></details>}
  <div className="vm-player-tabs vm-player-main-tabs" role="tablist" aria-label="Khu vực Arcade">{([{id:'avatar',label:'🎨 Avatar Studio'},{id:'fashion',label:'👕 Fashion Shop'},{id:'wardrobe',label:'🧥 Tủ đồ'},{id:'pet',label:'🐾 My Pet'},{id:'shop',label:'🎁 Rewards Shop'},{id:'room',label:'🏡 My Pet World'}] as const).map(t=><button key={t.id} role="tab" aria-selected={tab===t.id} type="button" className={tab===t.id?'selected':''} onClick={()=>{setTab(t.id);setNotice('')}}>{t.label}</button>)}</div>
  {(tab==='avatar'||tab==='fashion'||tab==='wardrobe')&&<AvatarStudio key={`${studentCode}:${tab}`} profile={profile} mode={tab} onSave={look=>update({look})} onBuy={item=>changeProfile(studentCode,{type:'buy',item:'fashion:'+item.id,price:item.price})}/>}
  {tab==='pet'&&<div className="vm-world-grid"><div className="vm-world-stage pet-stage"><PetArt pet={profile.pet} accessory={wornAccessory} className="vm-pet-stage-art" animate/><h4>{profile.petName||'Buddy'}</h4><p>🥕 Thức ăn: {profile.food} · Đã cho ăn: {profile.fed}</p><button className="vm-primary-action" type="button" disabled={profile.food<1} onClick={()=>{if(changeProfile(studentCode,{type:'feed'}))setNotice('Yummy! Thú cưng vui lắm! 💖')}}>🥕 Cho ăn</button></div><div className="vm-world-controls"><h4>Chọn thú cưng</h4><p>Toàn bộ nhân vật thú cưng và avatar cũ đều có ở đây.</p><div className="vm-pet-grid">{petChoices.map(x=><button key={x} type="button" aria-label={`Chọn thú cưng ${x}`} aria-pressed={profile.pet===x} className={profile.pet===x?'selected':''} onClick={()=>update({pet:x})}>{x}</button>)}</div><label className="vm-player-name">Tên thú cưng<input maxLength={18} value={profile.petName} onChange={e=>update({petName:e.target.value})}/></label><div className="vm-pet-section-head"><h4>Phụ kiện của Pet</h4><button type="button" className="vm-secondary-action" onClick={()=>setTab('shop')}>🎁 Mua thêm</button></div><p>Chọn để Pet đeo trực tiếp. Đổi hoặc tháo miễn phí.</p><div className="vm-pet-accessories">{petAccessories.map(a=><button key={a} type="button" aria-pressed={wornAccessory===a} className={wornAccessory===a?'selected':''} onClick={()=>update({accessory:a})}><PetArt pet={profile.pet} accessory={a}/><small>{PET_ACCESSORY_NAMES[a]}{wornAccessory===a?' ✓':''}</small></button>)}</div><p>Hoàn thành các hoạt động có chấm điểm để nhận XP, xu và thức ăn.</p><button type="button" className="vm-secondary-action" onClick={()=>setTab('room')}>🏡 Đến Pet World →</button></div></div>}
  {tab==='shop'&&<div className="vm-shop-panel"><div className="vm-shop-heading"><div><h4>🎁 Rewards Shop</h4><p>Hoàn thành bài học để kiếm xu và mở khóa vật phẩm.</p></div><strong>🪙 {profile.coins||0} xu</strong></div><div className="vm-shop-grid">{items.map(item=>{const has=item.kind==='bonus'?!!profile.bonusCard:owned.includes(item.id);const name=item.name;return <div className="vm-shop-item" key={item.id}><span className="vm-shop-emoji">{item.id}</span><strong>{name}</strong><small>{item.kind==='pet'?'Phụ kiện Pet':item.kind==='bonus'?'+10 XP · lượt nhận thưởng tiếp theo':'Pet World'}</small>{item.kind==='pet'&&has&&<button type="button" onClick={()=>{update({accessory:item.id});setTab('pet')}}>Đeo cho Pet</button>}<button type="button" disabled={has||(profile.coins||0)<item.price} onClick={()=>buy(item.id,item.price)}>{has?(item.kind==='bonus'?'✓ Đang kích hoạt':'✓ Đã sở hữu'):`🪙 ${item.price} · Mua`}</button></div>})}</div></div>}
  {tab==='room'&&<div className="vm-room-panel"><div className="vm-room-heading"><div><h4>🏡 My Pet World</h4><p>Trang trí căn phòng theo phong cách riêng của bạn.</p></div><button className="vm-secondary-action" type="button" onClick={()=>setTab('shop')}>🎁 Đến Shop</button></div><div className={`vm-room-scene ${scenes[profile.room||'🌿']?.cls||'garden'}`}><div className="vm-room-sky">{profile.room==='🌙'?'🌙 ⭐ ✨':profile.room==='🌊'?'☀️ ☁️':'☀️ ☁️ 🦋'}</div><div className="vm-room-avatar"><AvatarArt look={allowedLook(profile.look,profile.inventory)} animate/></div><div className="vm-room-pet"><PetArt pet={profile.pet} accessory={wornAccessory}/></div><div className="vm-room-name">{profile.petName||'Buddy'}</div><div className="vm-room-decor">{equipped.filter(x=>owned.includes(x)&&decor.includes(x)).map((x,i)=><span key={`${x}-${i}`}>{x}</span>)}</div><div className="vm-room-ground"/></div><div className="vm-room-settings"><div><h4>Chọn khung cảnh</h4><div className="vm-player-options">{Object.entries(scenes).map(([emoji,scene])=><button key={emoji} className={profile.room===emoji?'selected':''} onClick={()=>update({room:emoji})} title={scene.label}>{emoji}<small>{scene.label}</small></button>)}</div></div><div><h4>Đặt đồ trang trí</h4><p>Chạm để đặt hoặc cất đồ đã mua.</p><div className="vm-player-options">{decor.map(x=><button key={x} disabled={!owned.includes(x)} className={equipped.includes(x)?'selected':''} onClick={()=>toggleDecor(x)} title={owned.includes(x)?'Bật / tắt trang trí':'Mua tại Shop'}>{x}<small>{!owned.includes(x)?'🔒':equipped.includes(x)?'Đang đặt':'Đặt vào'}</small></button>)}</div></div></div></div>}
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
    if(!disposed){failures=0;setStatus('synced');setDetail('');}
   }catch(e:unknown){
    if(disposed)return;
    const code=typeof e==='object'&&e!==null&&'code'in e?String((e as {code:unknown}).code):'';
    const denied=code.includes('permission-denied')||code.includes('unauthenticated');
    blocked=denied;setStatus(denied?'denied':navigator.onLine?'error':'offline');
    setDetail(denied?'Chưa liên kết UID với hồ sơ hoặc thiếu quyền Firebase. Dữ liệu đang lưu trên thiết bị.':code||'Không thể đồng bộ lúc này');
    if(!denied){failures++;const delay=Math.min(60000,3000*2**Math.min(failures,4));retryTimer=setTimeout(()=>{if(!disposed)void sync()},delay);}
   }finally{busy=false;if(dirty&&!disposed){dirty=false;void sync();}}
  };
  const onUpdate=()=>{if(!disposed&&!blocked)void sync()};
  const onOnline=()=>{blocked=false;if(retryTimer)clearTimeout(retryTimer);void sync(true)};
  const onOffline=()=>setStatus('offline');
  window.addEventListener('vm-arcade-player-update',onUpdate);
  window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);window.addEventListener('vm-avatar-retry-sync',onOnline);
  void sync(true);
  return()=>{disposed=true;if(retryTimer)clearTimeout(retryTimer);window.removeEventListener('vm-arcade-player-update',onUpdate);window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);window.removeEventListener('vm-avatar-retry-sync',onOnline)};
 },[db,appId,studentCode]);
 if(!visible)return null;
 if(embedded){const level=levelFromXP(profile.xp);const start=50*(level-1)**2;const target=50*level**2;const progress=Math.max(0,Math.min(100,(profile.xp-start)/(target-start)*100));return <div className="vm-profile-bar"><div className="vm-profile-identity"><div className="vm-profile-avatar" aria-hidden="true"><AvatarArt small look={allowedLook(profile.look,profile.inventory)}/></div><div className="vm-profile-copy"><strong>{studentName}</strong><small>{subtitle}</small></div></div><div className="vm-profile-stats"><span className="vm-profile-pet" title={profile.petName}><PetArt pet={profile.pet} accessory={petAccessory(profile.accessory,profile.inventory)}/></span><span className="vm-profile-level">⭐ Level {level}</span><span className="vm-profile-coins">🪙 {profile.coins||0}</span><div className="vm-profile-xp"><small>{profile.xp-start}/{target-start} XP</small><div role="progressbar" aria-label="Tiến độ lên cấp" aria-valuenow={Math.round(progress)}><span style={{width:`${progress}%`}}/></div></div><span className="vm-profile-active">✨ Đang học</span></div></div>;}

 return <div className="vm-companion-wrap" style={{position:"static",display:"flex",justifyContent:"flex-end",pointerEvents:"none",marginBottom:8}}><div className="vm-companion" style={{cursor:"default"}} aria-label="Nhân vật đồng hành"><AvatarArt small look={allowedLook(profile.look,profile.inventory)}/><span className="vm-companion-pet"><PetArt pet={profile.pet} accessory={petAccessory(profile.accessory,profile.inventory)}/></span><span className="vm-companion-caption">⭐ {levelFromXP(profile.xp)} · 🪙 {profile.coins||0}</span></div><span className={`vm-companion-sync ${status}`} title={detail} aria-label={detail||'Trạng thái đồng bộ'}>{status==='synced'?'☁️':status==='connecting'?'↻':status==='offline'?'📴':status==='denied'?'🔒':'⚠️'}</span>{status==='denied'&&<small className="vm-companion-sync-help" title={detail}>Firebase cần cấp quyền</small>}</div>;
}
