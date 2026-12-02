import {useEffect,useState} from 'react';
import {doc,onSnapshot} from 'firebase/firestore';
import type {Firestore} from 'firebase/firestore';
export type Prices=Record<string,number>;
export function priceFor(item:{id:string;price:number},prices:Prices):number{const n=prices[item.id];return item.price>0&&Number.isInteger(n)&&n>=1&&n<=9999?n:item.price;}
export function useFashionPrices(db?:Firestore,appId?:string):Prices{const [prices,setPrices]=useState<Prices>({});useEffect(()=>{setPrices({});if(!db||!appId)return;return onSnapshot(doc(db,'artifacts',appId,'public','data','config','fashion_prices'),s=>setPrices(s.data()?.prices||{}),()=>setPrices({}));},[db,appId]);return prices;}
