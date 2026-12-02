import {priceFor} from './FashionPrices';
import type {Prices} from './FashionPrices';
import { useEffect,useRef,useState } from 'react';
import { UserRound, Smile, Scissors, Shirt, Footprints, Glasses, Crown, Backpack, Check, Shuffle, Undo2, RotateCcw, Ban, Coins, LockKeyhole, ChevronLeft, ChevronRight } from 'lucide-react';
import catalog from './avatar-catalog.json';
import { defaultLook, readProfile } from './AvatarProfile';
import type { Look,Profile,OutfitPreset } from './AvatarProfile';
import './avatar-studio.css';
import { clothingSlots,normalizeClothingColors,tintPixels } from './ClothingColor';
import type { ClothingSlot } from './ClothingColor';
export type FashionItem={id:string;name:string;category:string;slot:string;price:number;layer:string;thumbnail:string;zIndex:number;baseVariant?:string;collection?:string;recolorable?:boolean;defaultColor?:string;colorMask?:string};
export const fashionItems:FashionItem[]=catalog.items;
const slots=[['hair','Kiểu tóc'],['top','Áo'],['bottom','Quần / váy'],['shoes','Giày'],['glasses','Kính'],['headwear','Mũ / tai nghe'],['back','Balo / Cánh / Áo choàng'],['hairAccessory','Nơ']] as const;
const path=(s:string)=>`${import.meta.env.BASE_URL}avatar-assets/${s}`;
const hairColors=[['brown','Nâu','#865740','none'],['black','Đen','#342823','brightness(.55) saturate(.55)'],['gold','Vàng','#D7A75F','brightness(1.45) saturate(1.2) hue-rotate(15deg)'],['pink','Hồng','#DB99C1','brightness(1.35) hue-rotate(305deg)'],['purple','Tím','#9A85D3','brightness(1.18) hue-rotate(255deg)']] as const;
const skins=[['original','Da gốc','#F8BD94'],['light','Sáng','#FFD8B9'],['warm','Ấm','#E0A475'],['tan','Nâu sáng','#B77B50'],['deep','Nâu','#8A593A'],['rich','Nâu đậm','#68412B']] as const;
export function allowedLook(look:Look|undefined,inventory:string[]=[]):Look{const raw=look||defaultLook();const selected:Record<string,string>={};for(const item of fashionItems)if(raw.slots?.[item.slot]===item.id&&(item.price===0||inventory.includes('fashion:'+item.id)))selected[item.slot]=item.id;return {slots:selected,hairColor:hairColors.some(c=>c[0]===raw.hairColor)?raw.hairColor:'brown',skin:skins.some(c=>c[0]===raw.skin)?raw.skin:'original',eyes:raw.eyes==='happy'?'happy':'normal',brows:raw.brows==='soft'?'soft':'normal',mouth:['grin','surprise'].includes(raw.mouth||'')?raw.mouth:'normal',clothingColors:normalizeClothingColors(raw.clothingColors)}}
const tintCache=new Map<string,string>();
function ClothingLayer({src,color,mask,z}:{src:string;color?:string;mask?:string;z:number}){
 const key=`${src}|${color||''}|${mask||''}`;const [rendered,setRendered]=useState<{key:string;url:string}|null>(null);
 useEffect(()=>{if(!color)return;const hit=tintCache.get(key);if(hit){setRendered({key,url:hit});return;}let active=true;const image=new Image();image.onload=()=>{if(!active)return;try{const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);tintPixels(pixels.data,color,mask);ctx.putImageData(pixels,0,0);const url=canvas.toDataURL('image/png');if(tintCache.size>=24){const first=tintCache.keys().next().value;if(first)tintCache.delete(first);}tintCache.set(key,url);if(active)setRendered({key,url});}catch{/* Original image stays visible if canvas is unavailable. */}};image.src=src;return()=>{active=false;image.onload=null;};},[src,color,mask,key]);
 return <img draggable={false} alt="" src={rendered?.key===key?rendered.url:src} style={{zIndex:z}}/>;
}
export function AvatarArt({look,small=false,animate=false}:{look?:Look;small?:boolean;animate?:boolean}){const l=look||defaultLook();const colors=normalizeClothingColors(l.clothingColors);const selected=fashionItems.filter(i=>l.slots?.[i.slot]===i.id);const base=selected.find(i=>i.slot==='top')?.baseVariant||catalog.base.reference;const skin=skins.some(s=>s[0]===l.skin)&&l.skin!=='original'?base.replace('.png',`-${l.skin}.png`):base;const layers=[...selected.map(i=>({id:i.id,src:i.layer,z:i.zIndex,filter:i.slot==='hair'?hairColors.find(c=>c[0]===l.hairColor)?.[3]:undefined})),{id:'body',src:skin,z:10,filter:undefined},...(l.brows==='soft'?[{id:'brows',src:`expressions/brows-soft-${l.skin||'original'}.png`,z:20,filter:undefined}]:[]),...(l.eyes==='happy'?[{id:'eyes',src:`expressions/eyes-happy-${l.skin||'original'}.png`,z:20,filter:undefined}]:[]),...(['grin','surprise'].includes(l.mouth||'')?[{id:'mouth',src:`expressions/mouth-${l.mouth}-${l.skin||'original'}.png`,z:20,filter:undefined}]:[])].sort((a,b)=>a.z-b.z);return <div className={`vm-avatar-art${small?' mini':''}${animate?' living':''}`} role="img" aria-label="Nhân vật của bạn">{layers.map(x=>{const item=selected.find(i=>i.id===x.id);const tint=item?.price===0&&item.recolorable?colors[item.slot as ClothingSlot]:undefined;return tint&&tint!==item?.defaultColor?<ClothingLayer key={x.id} src={path((small?'mini/':'')+x.src)} color={tint} mask={item?.colorMask} z={x.z}/>:<img key={x.id} draggable={false} alt="" src={path((small?'mini/':'')+x.src)} style={{zIndex:x.z,filter:x.filter}}/>})}{animate&&l.eyes!=='happy'&&<img className="vm-avatar-blink" alt="" src={path(`${small?'mini/':''}expressions/eyes-happy-${l.skin||'original'}.png`)} style={{zIndex:21}}/>}{animate&&<span className="vm-avatar-bling" aria-hidden="true">✦</span>}</div>}
export function AvatarIdentity({studentCode}:{studentCode:string}){const [p,setP]=useState(()=>readProfile(studentCode));useEffect(()=>{const refresh=()=>setP(readProfile(studentCode));refresh();window.addEventListener('vm-arcade-player-update',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('vm-arcade-player-update',refresh);window.removeEventListener('storage',refresh)}},[studentCode]);return <AvatarArt small look={allowedLook(p.look,p.inventory)}/>}
const tabs = [
 {id:'skin',label:'Màu da',Icon:UserRound},
 {id:'face',label:'Khuôn mặt',Icon:Smile},
 {id:'hair',label:'Tóc',Icon:Scissors},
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
export default function AvatarStudio({profile,onSave,onBuy,onPresets,mode,prices=EMPTY_PRICES}:{prices?:Prices;profile:Profile;onSave:(look:Look)=>boolean;onBuy:(item:FashionItem)=>boolean;onPresets?:(presets:OutfitPreset[])=>boolean;mode:'avatar'|'fashion'|'wardrobe'}){
 const pricedItems=fashionItems.map(i=>({...i,price:priceFor(i,prices)}));
 const [draft,setDraft]=useState<Look>(()=>allowedLook(profile.look,profile.inventory));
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
 const owned=(i:FashionItem)=>i.price===0||!!profile.inventory?.includes('fashion:'+i.id);
 const change=(l:Look)=>{setPrevious(draft);setDraft(l);setMessage('');setPending(null)};
 const unowned=pricedItems.filter(i=>draft.slots[i.slot]===i.id&&!owned(i));
 const choose=(i:FashionItem)=>change({...draft,slots:{...draft.slots,[i.slot]:i.id}});
 const remove=(slot:string)=>{const s={...draft.slots};delete s[slot];change({...draft,slots:s})};
 const colorItem=pricedItems.find(i=>i.slot===category&&i.id===draft.slots[category]&&i.price===0&&i.recolorable);
 const colorSlot=clothingSlots.find(s=>s===category);
 const currentColor=colorSlot?draft.clothingColors?.[colorSlot]||colorItem?.defaultColor||'#ffffff':'#ffffff';
 const setColor=(color:string)=>{if(colorSlot&&colorItem)change({...draft,clothingColors:{...draft.clothingColors,[colorSlot]:color}})};
 const resetColor=()=>{if(!colorSlot)return;const next={...draft.clothingColors};delete next[colorSlot];change({...draft,clothingColors:next})};
 const random=()=>{const s:Record<string,string>={};for(const [slot] of slots){const opts=pricedItems.filter(i=>i.slot===slot&&owned(i));if(opts.length&&(slot==='hair'||slot==='top'||slot==='bottom'||Math.random()>.45))s[slot]=opts[Math.floor(Math.random()*opts.length)].id;}change({...draft,slots:s})};
 const visibleTabs=tabs.filter(t=>mode==='avatar'||(t.id!=='skin'&&t.id!=='face'));
 const currentIndex=visibleTabs.findIndex(t=>t.id===category);
 const switchTab=(id:string)=>{setCategory(id);setPending(null);if(panel.current)panel.current.scrollTop=0};
 const renderItems=(slot:string)=>{
  const visible=pricedItems.filter(i=>i.slot===slot&&(mode!=='wardrobe'||owned(i)));
  return <div className="vm-fashion-items">
   <button type="button" className="vm-fashion-none" onClick={()=>remove(slot)} aria-pressed={!draft.slots[slot]}><Ban size={25}/><small>{slot==='top'||slot==='bottom'?'Mặc định':'Không dùng'}</small></button>
   {visible.map(i=>{const active=draft.slots[i.slot]===i.id;return <div key={i.id} className={`vm-fashion-item${active?' selected':''}`}>
    <button type="button" className="vm-fashion-try" aria-pressed={active} onClick={()=>choose(i)}>
     <span className="vm-fashion-thumb"><img loading="lazy" alt="" src={path(i.thumbnail)} style={{filter:i.slot==='hair'?hairColors.find(c=>c[0]===draft.hairColor)?.[3]:undefined}}/>{active&&<span className="vm-fashion-selected-icon"><Check size={14}/></span>}</span>
     <strong>{i.name}</strong><small>{owned(i)?i.price===0?'Miễn phí':'✓ Đã sở hữu':<><Coins size={12}/> {i.price}</>}</small>
    </button>
    {active&&!owned(i)&&<button type="button" className="vm-fashion-buy" onClick={()=>setPending(i)}><LockKeyhole size={13}/> Mở khóa</button>}
   </div>})}
  </div>
 };
 const save=()=>setMessage(onSave(allowedLook(draft,profile.inventory))?'Đã lưu nhân vật!':'Chưa lưu được trên thiết bị.');
 return <section className="vm-fashion vm-fashion-v631">
  <div className="vm-fashion-stage">
   <div className="vm-fashion-stage-label">{mode==='fashion'?'PHÒNG THỬ ĐỒ':mode==='wardrobe'?'TỦ ĐỒ CỦA BẠN':'NHÂN VẬT CỦA BẠN'}</div>
   <AvatarArt look={draft} animate/>
   <div className="vm-fashion-actions"><button type="button" onClick={random} title="Phối ngẫu nhiên"><Shuffle size={17}/><span>Ngẫu nhiên</span></button><button type="button" disabled={!previous} onClick={()=>{if(previous){setDraft(previous);setPrevious(null);setPending(null);setMessage('')}}}><Undo2 size={17}/><span>Hoàn tác</span></button><button type="button" onClick={()=>change(defaultLook())}><RotateCcw size={17}/><span>Mặc định</span></button></div>
   <button type="button" className="vm-fashion-save" disabled={unowned.length>0} onClick={save}><Check size={18}/> Hoàn tất</button>
   {unowned.length>0&&<div className="vm-fashion-preview-lock"><p>Đang thử {unowned.length} món chưa sở hữu.</p><button type="button" onClick={()=>setPending(unowned[0])}>Mở khóa {unowned[0].name}</button></div>}
   {mode==='wardrobe'&&onPresets&&<div className="vm-outfit-presets"><h4>Bộ đồ yêu thích ({(profile.presets||[]).length}/6)</h4><div><input maxLength={24} value={presetName} placeholder="Tên bộ đồ" onChange={e=>setPresetName(e.target.value)}/><button type="button" disabled={!presetName.trim()||unowned.length>0||(profile.presets||[]).length>=6} onClick={()=>{if(onPresets([...(profile.presets||[]),{name:presetName.trim(),look:allowedLook(draft,profile.inventory)}]))setPresetName('')}}>Lưu bộ đồ</button></div>{(profile.presets||[]).map((p,i)=><div key={i}><button type="button" onClick={()=>change(allowedLook(p.look,profile.inventory))}>{p.name}</button><button type="button" aria-label={`Xóa ${p.name}`} onClick={()=>onPresets((profile.presets||[]).filter((_,j)=>i!==j))}>×</button></div>)}</div>}
   {message&&<p role="status" className="vm-fashion-note">{message}</p>}
  </div>
  <div className="vm-fashion-controls">
   <div className="vm-fashion-title"><h3>{mode==='fashion'?'Fashion Shop':mode==='wardrobe'?'Tủ đồ':'Avatar Studio'}</h3><b><Coins size={17}/> {profile.coins||0}</b></div>
   <nav ref={tabBar} className="vm-fashion-icon-tabs" aria-label="Danh mục tùy chỉnh">{visibleTabs.map(({id,label,Icon})=><button type="button" key={id} aria-pressed={category===id} title={label} onClick={()=>switchTab(id)}>{id==='bottom'?<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M5 3h14l2 18h-7l-2-12-2 12H3L5 3Z"/><path d="M5 7h14"/></svg>:<Icon size={23} strokeWidth={1.8}/>}<span>{label}</span></button>)}</nav>
   <div className="vm-fashion-panel" ref={panel}>
    {category==='skin'&&<div className="vm-fashion-section"><h4>Màu da</h4><p className="vm-fashion-subtitle">Chọn màu da bạn thích.</p><div className="vm-fashion-color-grid">{skins.map(([id,name,color])=><button type="button" key={id} title={name} aria-label={name} aria-pressed={draft.skin===id} onClick={()=>change({...draft,skin:id})}><span style={{background:color}}/></button>)}</div></div>}
    {category==='face'&&faceGroups.map(group=><div className="vm-fashion-section" key={group.key}><h4>{group.title}</h4><div className="vm-fashion-face-grid">{group.options.map(([id,label])=><button type="button" key={id} aria-pressed={(draft[group.key]||'normal')===id} onClick={()=>change({...draft,[group.key]:id})}><img alt="" src={path(`thumbnails/face/${group.key}-${id}.png`)}/><span>{label}</span></button>)}</div></div>)}
    {category==='hair'&&<><div className="vm-fashion-section"><h4>Màu tóc</h4><div className="vm-fashion-color-grid">{hairColors.map(([id,name,color])=><button type="button" key={id} title={name} aria-label={name} aria-pressed={draft.hairColor===id} onClick={()=>change({...draft,hairColor:id})}><span style={{background:color}}/></button>)}</div></div><div className="vm-fashion-section"><h4>Kiểu tóc</h4>{renderItems('hair')}</div></>}
    {category==='accessories'&&<><div className="vm-fashion-section"><h4>Balo, cánh và áo choàng</h4>{renderItems('back')}</div><div className="vm-fashion-section"><h4>Phụ kiện tóc</h4>{renderItems('hairAccessory')}</div></>}
    {!['skin','face','hair','accessories'].includes(category)&&<>
     {colorItem&&colorSlot&&<div className="vm-fashion-section"><h4>Màu {category==='top'?'áo':category==='bottom'?'quần':'giày'}</h4><p className="vm-fashion-subtitle">Đổi màu miễn phí · {colorItem.name}</p><div className="vm-fashion-color-grid">{palette.map(c=><button type="button" key={c} aria-label={`Màu ${c}`} aria-pressed={currentColor===c} onClick={()=>setColor(c)}><span style={{background:c}}/></button>)}</div><div className="vm-fashion-color-extra"><label className="vm-custom-color">Màu tùy chọn <input type="color" aria-label="Chọn màu trang phục tùy ý" value={currentColor} onChange={e=>setColor(e.target.value)}/></label><button type="button" onClick={resetColor}>Màu gốc</button></div></div>}
     <div className="vm-fashion-section"><h4>{visibleTabs.find(t=>t.id===category)?.label}</h4>{!colorItem&&clothingSlots.some(s=>s===category)&&<p className="vm-fashion-subtitle">Chọn món cơ bản miễn phí để đổi màu.</p>}{renderItems(category)}</div>
    </>}
   </div>
   <div className="vm-fashion-nav"><button type="button" disabled={currentIndex<=0} onClick={()=>switchTab(visibleTabs[currentIndex-1].id)}><ChevronLeft size={17}/> Trước</button><span>{currentIndex+1} / {visibleTabs.length}</span><button type="button" disabled={currentIndex>=visibleTabs.length-1} onClick={()=>switchTab(visibleTabs[currentIndex+1].id)}>Tiếp <ChevronRight size={17}/></button></div>
  </div>
  {pending&&<div className="vm-fashion-modal-backdrop" onClick={()=>setPending(null)}><div className="vm-fashion-confirm" role="dialog" aria-modal="true" aria-label="Xác nhận mua" onClick={e=>e.stopPropagation()}><img alt="" src={path(pending.thumbnail)}/><h4>Mở khóa {pending.name}?</h4><p>{pending.price} xu · {(profile.coins||0)<pending.price?'Bạn chưa đủ xu.':'Vật phẩm sẽ được thêm vào tủ đồ.'}</p><div><button type="button" onClick={()=>setPending(null)}>Hủy</button><button type="button" disabled={(profile.coins||0)<pending.price||owned(pending)} onClick={()=>{setMessage(onBuy(pending)?'Đã mua trên thiết bị. Giao dịch chờ đồng bộ nếu có kết nối.':'Không thể mua: kiểm tra số xu hoặc bộ nhớ.');setPending(null)}}>Xác nhận</button></div></div></div>}
 </section>
}
