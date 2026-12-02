import {useEffect,useRef,useState} from 'react';
import type {Firestore} from 'firebase/firestore';
import {CloudDraft} from './CloudDraft';
import type {DraftStatus} from './CloudDraft';
type Answers=Record<string,string>;
export function useAnswerDraft({db,appId,code,id,mode,signature,answers,setAnswers,submitted}:{db:Firestore;appId:string;code:string;id:string;mode:string;signature:string;answers:Answers;setAnswers:(v:Answers)=>void;submitted:boolean}){
 const key=id&&code?`vm_answer_v1:${encodeURIComponent(code)}:${encodeURIComponent(id)}:${mode}`:'';
 const revisionKey=key?`${key}:${signature}`:'';
 const [readyKey,setReadyKey]=useState('');const [status,setStatus]=useState<DraftStatus>('Chưa đồng bộ · lưu trên máy');
 const ref=useRef<CloudDraft|null>(null);const last=useRef('');const setter=useRef(setAnswers);setter.current=setAnswers;
 useEffect(()=>{if(!key){setReadyKey('');return;}let alive=true;const c=new CloudDraft(db,appId,code,id,mode,key,s=>{if(alive)setStatus(s)});ref.current=c;setReadyKey('');last.current='';
  void c.load().catch(()=>{}).then(()=>{if(!alive)return;let value:Answers={};try{const draft=JSON.parse(localStorage.getItem(key)||'null');if(draft?.signature===signature&&draft.answers&&typeof draft.answers==='object'&&!Array.isArray(draft.answers))value=Object.fromEntries(Object.entries(draft.answers).filter(([,v])=>typeof v==='string')) as Answers;}catch{/* no usable draft */}last.current=JSON.stringify(value);setter.current(value);setReadyKey(revisionKey);});
  const online=()=>void c.flush();window.addEventListener('online',online);return()=>{alive=false;window.removeEventListener('online',online);c.dispose();ref.current=null;};
 },[db,appId,code,id,mode,key,signature,revisionKey]);
 const ready=!key||readyKey===revisionKey;
 useEffect(()=>{if(!key||!ready||submitted)return;const text=JSON.stringify(answers);if(text===last.current)return;last.current=text;ref.current?.save(JSON.stringify({signature,answers}));},[key,ready,submitted,answers,signature]);
 return {ready,status,clear:()=>{ref.current?.save('null');}};
}
