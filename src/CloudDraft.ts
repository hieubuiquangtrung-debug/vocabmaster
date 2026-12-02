import {doc,getDocFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import type {Firestore,DocumentReference} from 'firebase/firestore';
type LocalMeta={revision:string;pending:boolean};
export type DraftStatus='Đã đồng bộ'|'Đang đồng bộ…'|'Chưa đồng bộ · lưu trên máy'|'Xung đột · lưu trên máy'|'Không lưu được trên máy';
const readMeta=(key:string):LocalMeta=>{try{return JSON.parse(localStorage.getItem(key+'__cloud')||'null')||{revision:'',pending:localStorage.getItem(key)!==null}}catch{return {revision:'',pending:true}}};
export class CloudDraft {
 private ref:DocumentReference;
 private revision='';private pending=false;private desired:string|null=null;private busy=false;private conflict=false;private last:string|null=null;private timer:ReturnType<typeof setTimeout>|undefined;private disposed=false;
 private db:Firestore;private key:string;private status:(s:DraftStatus)=>void;
 constructor(db:Firestore,appId:string,code:string,setId:string,mode:string,key:string,status:(s:DraftStatus)=>void){
  this.db=db;this.key=key;this.status=status;
  this.ref=doc(db,'artifacts',appId,'public','data','arcade_profiles',code,'drafts',encodeURIComponent(setId)+':'+mode);
 }
 private meta(){localStorage.setItem(this.key+'__cloud',JSON.stringify({revision:this.revision,pending:this.pending}));}
 private apply(payload:string){if(payload==='null')localStorage.removeItem(this.key);else localStorage.setItem(this.key,payload);}
 async load(){const meta=readMeta(this.key);this.revision=meta.revision;this.pending=meta.pending;const local=localStorage.getItem(this.key)||'null';
  try{const snap=await getDocFromServer(this.ref);if(this.disposed)return;const remote=snap.data();const rev=String(remote?.revision||'');const payload=typeof remote?.payload==='string'?remote.payload:'null';
   if(meta.pending&&rev!==meta.revision&&local!==payload){const keep=window.confirm('Có tiến độ khác trên Firebase. OK: giữ bản trên thiết bị này. Cancel: dùng bản đã đồng bộ.');if(!keep){this.apply(payload);this.pending=false;}else{this.pending=true;}}
   else if(!meta.pending){this.apply(payload);}
   this.revision=rev;this.meta();this.status(this.pending?'Chưa đồng bộ · lưu trên máy':'Đã đồng bộ');
  }catch{if(this.disposed)return;this.status('Chưa đồng bộ · lưu trên máy');}
  if(this.disposed)return;this.last=localStorage.getItem(this.key)||'null';if(this.pending){this.desired=this.last;void this.flush();}
 }
 save(payload:string){try{if(this.disposed||payload===this.last)return;this.apply(payload);this.last=payload;this.desired=payload;this.pending=true;this.meta();if(this.conflict){this.status('Xung đột · lưu trên máy');return;}if(new TextEncoder().encode(payload).length>400000){this.status('Chưa đồng bộ · lưu trên máy');return;}this.status('Đang đồng bộ…');if(this.timer)clearTimeout(this.timer);this.timer=setTimeout(()=>void this.flush(),350);}catch{this.status('Không lưu được trên máy');}}
 async flush(){if(this.busy||this.conflict||this.desired===null)return;this.busy=true;const payload=this.desired;if(new TextEncoder().encode(payload).length>400000){this.busy=false;return;}const revision=this.revision;const next=crypto.randomUUID();
  try{await runTransaction(this.db,async tx=>{const snap=await tx.get(this.ref);if(String(snap.data()?.revision||'')!==revision)throw Error('draft-conflict');tx.set(this.ref,{payload,revision:next,updatedAt:serverTimestamp()});});this.revision=next;this.pending=this.desired!==payload;if(!this.pending)this.desired=null;this.meta();this.status(this.pending?'Đang đồng bộ…':'Đã đồng bộ');}
  catch(e){this.conflict=e instanceof Error&&e.message==='draft-conflict';this.status(this.conflict?'Xung đột · lưu trên máy':'Chưa đồng bộ · lưu trên máy');}
  finally{this.busy=false;if(!this.conflict&&this.revision===next&&this.desired!==null)void this.flush();}
 }
 dispose(){this.disposed=true;if(this.timer)clearTimeout(this.timer);void this.flush();}
}

export function contentSignature(value:unknown){const text=JSON.stringify(value)||'';let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);return `v3-${text.length}-${(hash>>>0).toString(16)}`;}
