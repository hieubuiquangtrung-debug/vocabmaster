import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const tmp=new URL('../src/.pet-test-temp.mjs',import.meta.url);
try {
 const source=fs.readFileSync(new URL('../src/PetArt.tsx',import.meta.url),'utf8').replace("import './pet-studio.css';",'');
 fs.writeFileSync(tmp,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText);
 const {PetArt,PETS,FREE_PET_ACCESSORIES,PET_SHOP_ITEMS,availablePetAccessories,petAccessory,togglePetAccessory}=await import(tmp.href);
 assert.equal(PETS.length,34);assert.equal(new Set(PETS).size,34);assert.ok(PETS.includes('🦊')&&PETS.includes('🐣'));
 assert.equal(FREE_PET_ACCESSORIES.length,2);assert.equal(PET_SHOP_ITEMS.length,8);
 assert.equal(petAccessory('🎩',[]),'');assert.equal(petAccessory('🎩',['🎩']),'🎩');assert.equal(petAccessory('🎀',[]),'🎀');assert.equal(petAccessory('',[]),'');
 const all=availablePetAccessories(PET_SHOP_ITEMS.map(x=>x.id));assert.equal(all.length,11);
 for(const pet of PETS) for(const accessory of all){const markup=renderToStaticMarkup(React.createElement(PetArt,{pet,accessory}));assert.ok(markup.includes('vm-pet-base'));assert.equal(markup.includes('vm-pet-overlay'),Boolean(accessory));assert.ok(markup.includes(pet));}
 const multi=togglePetAccessory(togglePetAccessory('👑','🎀'),'🕶️');assert.equal(petAccessory(multi,['🕶️','👑']),multi);assert.equal(petAccessory(multi,[]),'🎀');assert.equal(togglePetAccessory(multi,'🧢'),'🎀|🕶️|🧢');assert.equal((renderToStaticMarkup(React.createElement(PetArt,{pet:'🐻',accessory:multi})).match(/vm-pet-overlay/g)||[]).length,3);
 console.log('PASS: 34 pets × 11 accessory states, old inventory eligibility, SVG overlays and no accessory state');
}finally{fs.rmSync(tmp,{force:true});}
