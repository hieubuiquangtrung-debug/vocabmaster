export const clothingSlots=['top','bottom','shoes'] as const;
export type ClothingSlot=typeof clothingSlots[number];
export type ClothingColors=Partial<Record<ClothingSlot,string>>;
export function normalizeClothingColors(value:unknown):ClothingColors {
 const out:ClothingColors={};if(!value||typeof value!=='object')return out;
 const source=value as Record<string,unknown>;
 for(const slot of clothingSlots){const color=source[slot];if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))out[slot]=color.toLowerCase()}
 return out;
}
export function tintPixels(pixels:Uint8ClampedArray,color:string,mask?:string):void {
 if(!/^#[0-9a-f]{6}$/i.test(color))return;
 const target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const eligible=(i:number)=>pixels[i+3]>0&&(mask!=='blue'||(pixels[i+2]-pixels[i]>10&&pixels[i+2]-pixels[i+1]>5));
 const light=(i:number)=>Math.round(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]);
 const histogram=new Uint32Array(256);let count=0;
 for(let i=0;i<pixels.length;i+=4){if(eligible(i)&&pixels[i+3]>128){histogram[light(i)]++;count++}}
 if(!count)return;
 let mid=0,sum=0;for(;mid<255;mid++){sum+=histogram[mid];if(sum>=count/2)break;}
 for(let i=0;i<pixels.length;i+=4){if(!eligible(i))continue;const delta=(light(i)-mid)/255;for(let c=0;c<3;c++)pixels[i+c]=target[c]+(delta>=0?(255-target[c])*delta*1.6:target[c]*delta*1.8);}
}
