import {priceFor} from './FashionPrices';
import {MOTIONS,motionOwned,fashionLevel,levelFor} from './WorldUnlocks';
import type {Prices} from './FashionPrices';
import { useEffect,useRef,useState } from 'react';
import { UserRound, Smile, Scissors, Shirt, Footprints, Glasses, Crown, Backpack, Check, Shuffle, Undo2, RotateCcw, Ban, Coins, LockKeyhole, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { defaultLook,mergeLookForMode } from './AvatarProfile';
import type { Look,Profile,OutfitPreset } from './AvatarProfile';
import './avatar-studio.css';
import { clothingSlots } from './ClothingColor';
import {AvatarArt,allowedLook,fashionItems,path,hairColors,skins} from './AvatarArt';
import type {FashionItem} from './AvatarArt';
export {AvatarArt,AvatarIdentity,allowedLook,fashionItems} from './AvatarArt';
export type {FashionItem} from './AvatarArt';
const slots=[['hair','Kiểu tóc'],['top','Áo'],['bottom','Quần / váy'],['shoes','Giày'],['glasses','Kính'],['headwear','Mũ / tai nghe'],['back','Balo / Cánh / Áo choàng'],['hairAccessory','Nơ']] as const;
const tabs = [
 {id:'skin',label:'Màu da',Icon:UserRound},
 {id:'face',label:'Khuôn mặt',Icon:Smile},
 {id:'hair',label:'Tóc',Icon:Scissors},
 {id:'motion',label:'Động tác',Icon:Sparkles},
 {id:'top',label:'Áo',Icon:Shirt},
 {id:'bottom',label:'Quần / váy',Icon:Shirt},
 {id:'shoes',label:'Giày',Icon:Footprints},
 {id:'glasses',label:'Kính',Icon:Glasses},
 {id:'headwear',label:'Mũ / tai nghe',Icon:Crown},
 {id:'accessories',label:'Phụ kiện',Icon:Backpack},
] as const;
const palette=['#ffffff','#202b40','#475d76','#30669c','#75c7b1','#48664a','#e4c05f','#eb844a','#be4b52','#b18ed8','#df92ab','#8d6649'];
const faceGroups=[{key:'eyes',title:'Mắt',options:[['normal','Mắt tròn'],['happy','Mắt cười']]},{key:'brows',title:'Lông mày',options:[['normal','Cong'],['soft','Mềm']]},{key:'mouth',title:'Biểu cảm',options:[['normal','Mỉm cười'],['grin','Cười tươi'],['surprise','Ngạc nhiên']]}] as const;
const EMPTY_PRICES:Prices={};
export default function AvatarStudio({profile,onSave,onBuy,onMotionBuy,onPresets,mode,prices=EMPTY_PRICES}:{prices?:Prices;profile:Profile;onSave:(look:Look)=>boolean;onBuy:(item:FashionItem)=>boolean;onMotionBuy?:(id:string,price:number,level:number)=>boolean;onPresets?:(presets:OutfitPreset[])=>boolean;mode:'avatar'|'fashion'|'wardrobe'}){
 const pricedItems=fashionItems.map(i=>({...i,price:priceFor(i,prices)}));
 const [draft,setDraft]=useState<Look>(()=>allowedLook(profile.look,profile.inventory));
 const dirty=useRef(false);
 const [previous,setPrevious]=useState<Look|null>(null);
 const [category,setCategory]=useState<string>(mode==='avatar'?'skin':'top');
 const [presetName,setPresetName]=useState('');
 const [message,setMessage]=useState('');
 const [pending,setPending]=useState<FashionItem|null>(null);
 useEffect(()=>{setPending(null)},[prices]);
 const panel=useRef<HTMLDivElement>(null);
 const tabBar=useRef<HTMLElement>(null);
 useEffect(()=>{const bar=tabBar.current;const active=bar?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');if(bar&&active){const left=active.getBoundingClientRect().left-bar.getBoundingClientRect().left+bar.scrollLeft;if(left<bar.scrollLeft)bar.scrollLeft=left;else if(left+active.offsetWidth>bar.scrollLeft+bar.clientWidth)bar.scrollLeft=left+active.offsetWidth-bar.clientWidth;}},[category]);
 useEffect(()=>{if(!pending)return;const listener=(e:KeyboardEvent)=>{if(e.key==='Escape')setPending(null)};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener)},[pending]);
 const level=levelFor(profile.xp);
 const owned=(i:FashionItem)=>i.price===0||!!profile.inventory?.includes('fashion:'+i.id);
 useEffect(()=>{if(!dirty.current){setDraft(allowedLook(profile.look,profile.inventory));setPrevious(null)}},[profile.look,profile.inventory]);
 const change=(l:Look)=>{dirty.current=true;setPrevious(draft);setDraft(l);setMessage('');setPending(null)};
 const unowned=pricedItems.filter(i=>draft.slots[i.slot]===i.id&&!owned(i));
 const choose=(i:FashionItem)=>change({...draft,slots:{...draft.slots,[i.slot]:i.id}});
 const remove=(slot:string)=>{const s={...draft.slots};delete s[slot];change({...draft,slots:s})};
 const colorItem=pricedItems.find(i=>i.slot===category&&i.id===draft.slots[category]&&i.price===0&&i.recolorable);
 const colorSlot=clothingSlots.find(s=>s===category);
 const currentColor=colorSlot?draft.clothingColors?.[colorSlot]||colorItem?.defaultColor||'#ffffff':'#ffffff';
 const setColor=(color:string)=>{if(colorSlot&&colorItem)change({...draft,clothingColors:{...draft.clothingColors,[colorSlot]:color}})};
 const resetColor=()=>{if(!colorSlot)return;const next={...draft.clothingColors};delete next[colorSlot];change({...draft,clothingColors:next})};
 const characterSlots=mode==='avatar'?slots.filter(([s])=>s==='hair'):slots.filter(([s])=>s!=='hair');
 const random=()=>{const s={...draft.slots};for(const [slot] of characterSlots){const opts=pricedItems.filter(i=>i.slot===slot&&owned(i));if(opts.length&&(slot==='hair'||slot==='top'||slot==='bottom'||Math.random()>.45))s[slot]=opts[Math.floor(Math.random()*opts.length)].id;}change({...draft,slots:s})};
 const reset=()=>{const d=defaultLook();const next={...draft.slots};for(const [slot] of characterSlots){delete next[slot];if(d.slots[slot])next[slot]=d.slots[slot];}change(mode==='avatar'?{...draft,slots:next,skin:d.skin,hairColor:d.hairColor,eyes:'normal',brows:'normal',mouth:'normal',motion:'idle'}:{...draft,slots:next,clothingColors:{}})};
 const visibleTabs=tabs.filter(t=>mode==='avatar'?['skin','face','hair','motion'].includes(t.id):!['skin','face','hair','motion'].includes(t.id));
 const currentIndex=visibleTabs.findIndex(t=>t.id===category);
 const switchTab=(id:string)=>{setCategory(id);setPending(null);if(panel.current)panel.current.scrollTop=0};
 const renderItems=(slot:string)=>{
  const visible=pricedItems.filter(i=>i.slot===slot&&(mode!=='wardrobe'||owned(i)));
  return <div className="vm-fashion-items">
   <button type="button" className="vm-fashion-none" onClick={()=>remove(slot)} aria-pressed={!draft.slots[slot]}><Ban size={25}/><small>{slot==='top'||slot==='bottom'?'Mặc định':'Không dùng'}</small></button>
   {visible.map(i=>{const active=draft.slots[i.slot]===i.id;return <div key={i.id} className={`vm-fashion-item${active?' selected':''}`}>
    <button type="button" className="vm-fashion-try" aria-pressed={active} onClick={()=>choose(i)}>
     <span className="vm-fashion-thumb"><img loading="lazy" alt="" src={path(i.thumbnail)} style={{filter:i.slot==='hair'?hairColors.find(c=>c[0]===draft.hairColor)?.[3]:undefined}}/>{active&&<span className="vm-fashion-selected-icon"><Check size={14}/></span>}</span>
     <strong>{i.name}</strong><small>{owned(i)?i.price===0?'Miễn phí':'✓ Đã sở hữu':<><Coins size={12}/> {i.price}{fashionLevel(i.id)>level&&<span className="vm-level-lock">🔒 Level {fashionLevel(i.id)}</span>}</>}</small>
    </button>
    {active&&!owned(i)&&<button type="button" className="vm-fashion-buy" disabled={level<fashionLevel(i.id)} onClick={()=>setPending(i)}><LockKeyhole size={13}/> {level<fashionLevel(i.id)?`Level ${fashionLevel(i.id)}`:"Mở khóa"}</button>}
   </div>})}
  </div>
 };
 const save=()=>{const next=mergeLookForMode(allowedLook(profile.look,profile.inventory),allowedLook(draft,profile.inventory),mode);if(onSave(next)){dirty.current=false;setDraft(next);setPrevious(null);setMessage('Đã lưu nhân vật!')}else setMessage('Chưa lưu được. Bạn thử lại nhé.')};
 return <section className="vm-fashion vm-fashion-v631">
  <div className="vm-fashion-stage">
   <div className="vm-fashion-stage-label">{mode==='fashion'?'PHÒNG THỬ ĐỒ':mode==='wardrobe'?'TỦ ĐỒ CỦA BẠN':'NHÂN VẬT CỦA BẠN'}</div>
   <AvatarArt look={draft} animate/>
   <div className="vm-fashion-actions"><button type="button" onClick={random} title="Phối ngẫu nhiên"><Shuffle size={17}/><span>Ngẫu nhiên</span></button><button type="button" disabled={!previous} onClick={()=>{if(previous){setDraft(previous);setPrevious(null);setPending(null);setMessage('')}}}><Undo2 size={17}/><span>Hoàn tác</span></button><button type="button" onClick={reset}><RotateCcw size={17}/><span>Mặc định</span></button></div>
   <button type="button" className="vm-fashion-save" disabled={unowned.length>0||!motionOwned(draft.motion||'idle',profile.inventory)} onClick={save}><Check size={18}/> Hoàn tất</button>
   {unowned.length>0&&<div className="vm-fashion-preview-lock"><p>Đang thử {unowned.length} món chưa sở hữu.</p><button type="button" disabled={level<fashionLevel(unowned[0].id)} onClick={()=>setPending(unowned[0])}>{level<fashionLevel(unowned[0].id)?`Mở ở Level ${fashionLevel(unowned[0].id)}`:`Mở khóa ${unowned[0].name}`}</button></div>}
   {mode==='wardrobe'&&onPresets&&<div className="vm-outfit-presets"><h4>Bộ đồ yêu thích ({(profile.presets||[]).length}/6)</h4><div><input maxLength={24} value={presetName} placeholder="Tên bộ đồ" onChange={e=>setPresetName(e.target.value)}/><button type="button" disabled={!presetName.trim()||unowned.length>0||(profile.presets||[]).length>=6} onClick={()=>{if(onPresets([...(profile.presets||[]),{name:presetName.trim(),look:allowedLook(draft,profile.inventory)}]))setPresetName('')}}>Lưu bộ đồ</button></div>{(profile.presets||[]).map((p,i)=><div key={i}><button type="button" onClick={()=>{const preset=allowedLook(p.look,profile.inventory);change({...draft,slots:{...Object.fromEntries(Object.entries(preset.slots).filter(([k])=>k!=='hair')),...(draft.slots.hair?{hair:draft.slots.hair}:{})},clothingColors:preset.clothingColors})}}>{p.name}</button><button type="button" aria-label={`Xóa ${p.name}`} onClick={()=>onPresets((profile.presets||[]).filter((_,j)=>i!==j))}>×</button></div>)}</div>}
   {message&&<p role="status" className="vm-fashion-note">{message}</p>}
  </div>
  <div className="vm-fashion-controls">
   <div className="vm-fashion-title"><h3>{mode==='fashion'?'Fashion Shop':mode==='wardrobe'?'Tủ đồ':'Tạo nhân vật'}</h3><b><Coins size={17}/> {profile.coins||0}</b></div>
   <nav ref={tabBar} style={{gridTemplateColumns:`repeat(${visibleTabs.length},minmax(0,1fr))`}} className="vm-fashion-icon-tabs" aria-label="Danh mục tùy chỉnh">{visibleTabs.map(({id,label,Icon})=><button type="button" key={id} aria-pressed={category===id} title={label} onClick={()=>switchTab(id)}>{id==='bottom'?<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M5 3h14l2 18h-7l-2-12-2 12H3L5 3Z"/><path d="M5 7h14"/></svg>:<Icon size={23} strokeWidth={1.8}/>}<span>{label}</span></button>)}</nav>
   <div className="vm-fashion-panel" ref={panel}>
    {category==='skin'&&<div className="vm-fashion-section"><h4>Màu da</h4><p className="vm-fashion-subtitle">Chọn màu da bạn thích.</p><div className="vm-fashion-color-grid">{skins.map(([id,name,color])=><button type="button" key={id} title={name} aria-label={name} aria-pressed={draft.skin===id} onClick={()=>change({...draft,skin:id})}><span style={{background:color}}/></button>)}</div></div>}
    {category==='face'&&faceGroups.map(group=><div className="vm-fashion-section" key={group.key}><h4>{group.title}</h4><div className="vm-fashion-face-grid">{group.options.map(([id,label])=><button type="button" key={id} aria-pressed={(draft[group.key]||'normal')===id} onClick={()=>change({...draft,[group.key]:id})}><img alt="" src={path(`thumbnails/face/${group.key}-${id}.png`)}/><span>{label}</span></button>)}</div></div>)}
    {category==='hair'&&<><div className="vm-fashion-section"><h4>Màu tóc</h4><div className="vm-fashion-color-grid">{hairColors.map(([id,name,color])=><button type="button" key={id} title={name} aria-label={name} aria-pressed={draft.hairColor===id} onClick={()=>change({...draft,hairColor:id})}><span style={{background:color}}/></button>)}</div></div><div className="vm-fashion-section"><h4>Kiểu tóc</h4>{renderItems('hair')}</div></>}
    {category==='motion'&&<div className="vm-fashion-section"><h4>Động tác của bạn</h4><p className="vm-fashion-subtitle">Thử động tác, mở khóa bằng xu rồi bấm Hoàn tất để lưu.</p><div className="vm-motion-grid">{MOTIONS.map(m=>{const has=motionOwned(m.id,profile.inventory);return <article key={m.id}><button type="button" aria-pressed={(draft.motion||'idle')===m.id} onClick={()=>change({...draft,motion:m.id})}><span>{m.icon}</span><strong>{m.name}</strong><small>{has?'✓ Đã sở hữu':`🪙 ${m.price} xu · Level ${m.level}`}</small></button>{!has&&<button type="button" disabled={level<m.level||(profile.coins||0)<m.price} onClick={()=>{if(window.confirm(`Mở khóa ${m.name} với ${m.price} xu?`)&&onMotionBuy?.(m.id,m.price,m.level)){change({...draft,motion:m.id});setMessage('Đã mở khóa động tác!')}}}>{level<m.level?`🔒 Level ${m.level}`:'Mở khóa'}</button>}</article>})}</div></div>}
    {category==='accessories' &&<><div className="vm-fashion-section"><h4>Balo, cánh và áo choàng</h4>{renderItems('back')}</div><div className="vm-fashion-section"><h4>Phụ kiện tóc</h4>{renderItems('hairAccessory')}</div></>}
    {!['skin','face','hair','motion','accessories'].includes(category)&&<>
     {colorItem&&colorSlot&&<div className="vm-fashion-section"><h4>Màu {category==='top'?'áo':category==='bottom'?'quần':'giày'}</h4><p className="vm-fashion-subtitle">Đổi màu miễn phí · {colorItem.name}</p><div className="vm-fashion-color-layout"><div className="vm-fashion-color-grid">{palette.map(c=><button type="button" key={c} aria-label={`Màu ${c}`} aria-pressed={currentColor===c} onClick={()=>setColor(c)}><span style={{background:c}}/></button>)}</div><div className="vm-fashion-color-extra"><label className="vm-custom-color">Màu tùy chọn <input type="color" aria-label="Chọn màu trang phục tùy ý" value={currentColor} onChange={e=>setColor(e.target.value)}/></label><button type="button" onClick={resetColor}>Màu gốc</button></div></div></div>}
     <div className="vm-fashion-section"><h4>{visibleTabs.find(t=>t.id===category)?.label}</h4>{!colorItem&&clothingSlots.some(s=>s===category)&&<p className="vm-fashion-subtitle">Chọn món cơ bản miễn phí để đổi màu.</p>}{renderItems(category)}</div>
    </>}
   </div>
   <div className="vm-fashion-nav"><button type="button" disabled={currentIndex<=0} onClick={()=>switchTab(visibleTabs[currentIndex-1].id)}><ChevronLeft size={17}/> Trước</button><span>{currentIndex+1} / {visibleTabs.length}</span><button type="button" disabled={currentIndex>=visibleTabs.length-1} onClick={()=>switchTab(visibleTabs[currentIndex+1].id)}>Tiếp <ChevronRight size={17}/></button></div>
  </div>
  {pending&&<div className="vm-fashion-modal-backdrop" onClick={()=>setPending(null)}><div className="vm-fashion-confirm" role="dialog" aria-modal="true" aria-label="Xác nhận mua" onClick={e=>e.stopPropagation()}><img alt="" src={path(pending.thumbnail)}/><h4>Mở khóa {pending.name}?</h4><p>{pending.price} xu · {(profile.coins||0)<pending.price?'Bạn chưa đủ xu.':'Vật phẩm sẽ được thêm vào tủ đồ.'}</p><div><button type="button" onClick={()=>setPending(null)}>Hủy</button><button type="button" disabled={(profile.coins||0)<pending.price||owned(pending)||level<fashionLevel(pending.id)} onClick={()=>{setMessage(onBuy(pending)?'Đã mua vật phẩm!':'Chưa thể mua vật phẩm.');setPending(null)}}>Xác nhận</button></div></div></div>}
 </section>
}
