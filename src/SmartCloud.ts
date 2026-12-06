import { useEffect } from 'react';
import { doc, runTransaction, serverTimestamp, getDocFromServer } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { cleanSmart, cloudSmart, mergeSmart, readSmart, saveSmart } from './smart-learning-engine';
import type { SmartData } from './smart-learning-engine';
const LIMIT=650000; // UTF-8 bytes, comfortably under Firestore's 1 MiB document limit.
export function decodeSmart(payload:unknown):SmartData {if(typeof payload!=='string')return cleanSmart(null);try{return cleanSmart(JSON.parse(payload));}catch{return cleanSmart(null);}}
export function encodeSmart(data:SmartData){return JSON.stringify(cloudSmart(data));}
/** One background listener per signed-in student. No writes to reward balances. */
export function useSmartCloud(db:Firestore,appId:string,studentCode:string){
 useEffect(()=>{
  const code=studentCode.trim();const uid=getAuth(db.app).currentUser?.uid;if(!code||!uid)return;
  const ref=doc(db,'artifacts',appId,'public','data','learning_profiles',code);
  let disposed=false,busy=false,again=false;let timer:ReturnType<typeof setTimeout>|undefined;
  const active=()=>!disposed&&getAuth(db.app).currentUser?.uid===uid;
  const sync=async()=>{
   if(!active()||!navigator.onLine)return;if(busy){again=true;return;}busy=true;
   try{
    const local=readSmart(code);const initial=await getDocFromServer(ref);if(!active())return;
    const remote=decodeSmart(initial.data()?.payload);const merged=mergeSmart(local,remote);
    const payload=encodeSmart(merged);
    if(payload===encodeSmart(remote)){saveSmart(code,mergeSmart(readSmart(code),remote),true);return;}
    if(new TextEncoder().encode(payload).length>LIMIT){saveSmart(code,mergeSmart(readSmart(code),remote),true);console.warn('Learning profile exceeds sync size; local progress retained.');return;}
    const result=await runTransaction(db,async tx=>{
      const snap=await tx.get(ref);const current=decodeSmart(snap.data()?.payload);
      const combined=mergeSmart(current,readSmart(code));const next=encodeSmart(combined);
      if(!active())throw Error('session-ended');
      if(new TextEncoder().encode(next).length>LIMIT)throw Error('learning-profile-size');
      if(next!==encodeSmart(current))tx.set(ref,{studentCode:code,payload:next,updatedAt:serverTimestamp()});
      return combined;
    });
    if(active())saveSmart(code,mergeSmart(readSmart(code),result),true);
   }catch(e){if(active())console.warn('Learning progress sync postponed',e instanceof Error?e.name:'unknown');}
   finally{busy=false;if(again&&!disposed){again=false;schedule();}}
  };
  const schedule=()=>{if(disposed)return;if(timer)clearTimeout(timer);timer=setTimeout(()=>void sync(),650);};
  const changed=(e:Event)=>{const detail=(e as CustomEvent).detail;if(detail?.studentCode===code&&!detail.remote)schedule();};
  const resume=()=>{if(document.visibilityState==='visible')void sync();};
  window.addEventListener('vm-smart-learning-change',changed);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);const interval=setInterval(resume,45000);void sync();
  return()=>{disposed=true;if(timer)clearTimeout(timer);clearInterval(interval);window.removeEventListener('vm-smart-learning-change',changed);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};
 },[db,appId,studentCode]);
}
