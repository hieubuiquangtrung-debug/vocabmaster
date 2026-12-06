import {signInWithCustomToken} from 'firebase/auth';
import type {Auth} from 'firebase/auth';
export async function accountRequest<T>(body:Record<string,string>,auth?:Auth):Promise<T>{
 const token=auth?.currentUser?await auth.currentUser.getIdToken():null;
 let response:Response;
 try{response=await fetch('/api/student-account',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body),cache:'no-store'});}catch{throw Error('Chưa kết nối được. Bạn hãy thử lại nhé.');}
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data)throw Error(data?.error||'Chưa đăng nhập được. Bạn hãy thử lại nhé.');
 return data as T;
}
export async function studentLogin(auth:Auth,code:string){
 const {customToken}=await accountRequest<{customToken:string}>({action:'login',code});
 return signInWithCustomToken(auth,customToken);
}
