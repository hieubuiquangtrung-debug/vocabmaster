import assert from 'node:assert/strict';
import ts from 'typescript';
import fs from 'node:fs';
// transpile isolated module using installed TypeScript; imports resolve via project node_modules
const tmp = new URL('../src/.avatar-test-temp.mjs',import.meta.url);
const colorTmp=new URL('../src/.clothing-test-temp.mjs',import.meta.url);
try {
 fs.writeFileSync(colorTmp,ts.transpileModule(fs.readFileSync(new URL('../src/ClothingColor.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
 const {normalizeClothingColors,tintPixels}=await import(colorTmp.href);
 fs.writeFileSync(tmp,ts.transpileModule(fs.readFileSync(new URL('../src/AvatarProfile.ts',import.meta.url),'utf8').replace("'./ClothingColor'","'./.clothing-test-temp.mjs'"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
 const {applyAction,initial,migratePetUnlocks}=await import(tmp.href);
 let p={...initial(),coins:100,inventory:['🧸'],xp:50};
 const buy={type:'buy',item:'fashion:mint_hoodie',price:85};
 p=applyAction(p,buy);assert.equal(p.coins,15);assert.deepEqual(p.inventory,['🧸','fashion:mint_hoodie']);assert.equal(applyAction(p,buy),null);
 assert.equal(applyAction(p,{type:'buy',item:'fashion:royal_crown',price:180}),null);
 const reward={type:'reward',claim:'2026-12-01:set:quiz',percent:100};p=applyAction(p,reward);assert.equal(p.coins,20);assert.equal(p.xp,70);assert.equal(applyAction(p,reward),null);
 p=applyAction(p,{type:'patch',patch:{coins:9999,look:{slots:{top:'mint_hoodie'},skin:'original',hairColor:'brown'}}});assert.equal(p.coins,20);assert.equal(p.look.slots.top,'mint_hoodie');
 p=applyAction(p,{type:'feed'});assert.equal(p.food,0);assert.equal(p.fed,1);assert.equal(applyAction(p,{type:'feed'}),null);
 const catalog=JSON.parse(fs.readFileSync(new URL('../src/avatar-catalog.json',import.meta.url)));assert.equal(catalog.items.length,100);assert.equal(new Set(catalog.items.map(i=>i.id)).size,100);assert.equal(catalog.items.filter(i=>i.recolorable&&i.price===0).length,3);assert.deepEqual(normalizeClothingColors({top:'#FF00A1',bottom:'#123456',shoes:'bad',other:'#123456'}),{top:'#ff00a1',bottom:'#123456'});const pixels=new Uint8ClampedArray([100,130,210,255,250,250,250,255,0,0,0,0]);tintPixels(pixels,'#ab1234','blue');assert.deepEqual([...pixels],[171,18,52,255,250,250,250,255,0,0,0,0]);p=applyAction(p,{type:'patch',patch:{look:{slots:{top:'lavender_tee',bottom:'cream_shorts',shoes:'everyday_shoes'},skin:'original',hairColor:'brown',clothingColors:{top:'#112233',bottom:'#aabbcc',shoes:'#445566'}}}});assert.equal(p.coins,20);assert.deepEqual(p.look.clothingColors,{top:'#112233',bottom:'#aabbcc',shoes:'#445566'});for(const i of catalog.items){for(const file of [i.layer,i.thumbnail,i.baseVariant].filter(Boolean))assert.ok(fs.existsSync(new URL('../public/avatar-assets/'+file,import.meta.url)),file);}
 // Phase 6.4: only new operations use easier rewards; replay legacy ops unchanged.
 const fresh=initial();
 const earn=(percent,claim='2026-12-02:unit:quiz',completionOnly=false)=>({type:'reward',claim,percent,policy:2,completionOnly});
 for(const [percent,coins] of [[0,8],[50,13],[80,16],[90,17],[100,23]]){const result=applyAction(fresh,earn(percent));assert.equal(result.coins,coins);assert.equal(result.food,1);assert.equal(applyAction(result,earn(percent)),null);}
 const flash=applyAction(fresh,earn(0,'2026-12-02:unit:flashcards',true));assert.equal(flash.coins,8);assert.ok(!flash.awards.includes('perfect'));
 const second=applyAction(flash,earn(100));assert.equal(second.coins,31);assert.equal(second.xp,30);
 const old=applyAction(fresh,{type:'reward',claim:'old',percent:100});assert.equal(old.coins,5);
 const room=applyAction({...fresh,coins:80},{type:'buy',item:'🛏️',price:45,room:true});assert.equal(room.coins,35);assert.deepEqual(room.decorations,['🛏️']);
 const moved=applyAction(room,{type:'patch',patch:{room:'🏠',roomPositions:{'🛏️':{x:105,y:-20},'🪑':{x:12,y:40}},coins:999}});assert.deepEqual(moved.roomPositions,{'🛏️':{x:92,y:12}});assert.equal(moved.coins,35);assert.equal(moved.room,'🏠');assert.deepEqual(moved.inventory,['🛏️']);
 assert.ok(fs.existsSync(new URL('../public/avatar-assets/audio/yay.mp3',import.meta.url)));
 const r3=(n)=>({type:'reward',claim:`2026-12-02:unit${n}:quiz`,percent:100,policy:3});
 let q=initial();q=applyAction(q,r3(1),1000);assert.equal(q.coins,28);q=applyAction(q,r3(2),2000);assert.equal(q.coins,51);q=applyAction(q,r3(3),3000);assert.equal(q.coins,104);assert.equal(applyAction(q,r3(3)),null);assert.equal(q.coinHistory.length,3);assert.equal(q.coinHistory[2].balance,q.coins);q=applyAction(q,{type:'patch',patch:{presets:[{name:'Sport',look:{slots:{},skin:'original',hairColor:'brown'}}]}});assert.equal(q.presets[0].name,'Sport');
 // 7.4.7: no loss of equipped legacy pets or items, level/price checks on new purchases.
 const legacy=migratePetUnlocks({...fresh,petUnlockVersion:undefined,pet:'🐲',accessory:'👑|🌈',coins:500,inventory:['🎩','🛏️']});
 assert.deepEqual(legacy.inventory,['🎩','🛏️','pet:🐲','👑','🌈']);assert.equal(legacy.coins,500);assert.equal(migratePetUnlocks(legacy),legacy);
 assert.equal(applyAction(legacy,{type:'patch',petPolicy:1,patch:{pet:'🦄'}}),null);
 assert.equal(applyAction(legacy,{type:'patch',petPolicy:1,patch:{accessory:'⭐'}}),null);
 const switched=applyAction(legacy,{type:'patch',petPolicy:1,patch:{pet:'🐣',accessory:''}});
 assert.equal(applyAction(switched,{type:'patch',petPolicy:1,patch:{pet:'🐲',accessory:'👑|🌈'}}).pet,'🐲');
 assert.equal(applyAction(legacy,{type:'buy',shopPolicy:1,item:'pet:🦄',price:160}),null);
 const ready={...legacy,xp:50*14**2};assert.equal(applyAction(ready,{type:'buy',shopPolicy:1,item:'pet:🦄',price:0}),null);
 const bought=applyAction(ready,{type:'buy',shopPolicy:1,item:'pet:🦄',price:160});assert.equal(bought.coins,340);assert(bought.inventory.includes('pet:🦄'));
 assert.equal(applyAction(bought,{type:'buy',shopPolicy:1,item:'pet:🦄',price:160}),null);
 assert.equal(applyAction(bought,{type:'patch',petPolicy:1,patch:{pet:'🦄'}}).pet,'🦄');
 assert.equal(applyAction({...fresh,coins:500},{type:'buy',shopPolicy:1,item:'🏰',price:25,room:true}),null);
 assert.equal(applyAction(fresh,{type:'patch',patch:{pet:'🦄',accessory:'⭐'}}).inventory.includes('pet:🦄'),true); // old pending op
 console.log('PASS: pet migration, locked selections, price/level checks, duplicate buy and legacy replay');
 console.log('PASS: 6.4 reward 8–23, flashcards, repeat protection, legacy rewards, room purchase and position bounds');
 console.log('PASS: purchase, duplicate, insufficient funds, reward dedup, profile patch, pet feed, all 100 catalog items, 3 free recolorable items, custom colors and unchanged coins');
} finally {fs.rmSync(tmp,{force:true});fs.rmSync(colorTmp,{force:true});}
