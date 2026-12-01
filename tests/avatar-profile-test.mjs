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
 const {applyAction,initial}=await import(tmp.href);
 let p={...initial(),coins:100,inventory:['🧸'],xp:50};
 const buy={type:'buy',item:'fashion:mint_hoodie',price:85};
 p=applyAction(p,buy);assert.equal(p.coins,15);assert.deepEqual(p.inventory,['🧸','fashion:mint_hoodie']);assert.equal(applyAction(p,buy),null);
 assert.equal(applyAction(p,{type:'buy',item:'fashion:royal_crown',price:180}),null);
 const reward={type:'reward',claim:'2026-12-01:set:quiz',percent:100};p=applyAction(p,reward);assert.equal(p.coins,20);assert.equal(p.xp,70);assert.equal(applyAction(p,reward),null);
 p=applyAction(p,{type:'patch',patch:{coins:9999,look:{slots:{top:'mint_hoodie'},skin:'original',hairColor:'brown'}}});assert.equal(p.coins,20);assert.equal(p.look.slots.top,'mint_hoodie');
 p=applyAction(p,{type:'feed'});assert.equal(p.food,0);assert.equal(p.fed,1);assert.equal(applyAction(p,{type:'feed'}),null);
 const catalog=JSON.parse(fs.readFileSync(new URL('../src/avatar-catalog.json',import.meta.url)));assert.equal(catalog.items.length,40);assert.equal(new Set(catalog.items.map(i=>i.id)).size,40);assert.equal(catalog.items.filter(i=>i.recolorable&&i.price===0).length,3);assert.deepEqual(normalizeClothingColors({top:'#FF00A1',bottom:'#123456',shoes:'bad',other:'#123456'}),{top:'#ff00a1',bottom:'#123456'});const pixels=new Uint8ClampedArray([100,130,210,255,250,250,250,255,0,0,0,0]);tintPixels(pixels,'#ab1234','blue');assert.deepEqual([...pixels],[171,18,52,255,250,250,250,255,0,0,0,0]);p=applyAction(p,{type:'patch',patch:{look:{slots:{top:'lavender_tee',bottom:'cream_shorts',shoes:'everyday_shoes'},skin:'original',hairColor:'brown',clothingColors:{top:'#112233',bottom:'#aabbcc',shoes:'#445566'}}}});assert.equal(p.coins,20);assert.deepEqual(p.look.clothingColors,{top:'#112233',bottom:'#aabbcc',shoes:'#445566'});for(const i of catalog.items){for(const file of [i.layer,i.thumbnail,i.baseVariant].filter(Boolean))assert.ok(fs.existsSync(new URL('../public/avatar-assets/'+file,import.meta.url)),file);}
 console.log('PASS: purchase, duplicate, insufficient funds, reward dedup, profile patch, pet feed, all 40 catalog items, 3 free recolorable items, custom colors and unchanged coins');
} finally {fs.rmSync(tmp,{force:true});fs.rmSync(colorTmp,{force:true});}
