import {signInWithCustomToken} from 'firebase/auth';
import type {Auth} from 'firebase/auth';
export async function accountRequest<T>(body:Record<string,string>,auth?:Auth):Promise<T>{
 const token=auth?.currentUser?await auth.currentUser.getIdToken():null;
 let response:Response;
 try{response=await fetch('/api/student-account',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body),cache:'no-store'});}catch{throw Error('Không kết nối được máy chủ tài khoản. Kiểm tra mạng hoặc dùng website đã deploy.');}
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data)throw Error(data?.error||'API chưa chạy. Mở website đã deploy, hoặc chạy Vercel dev (xem UPDATE_7_1_1.md).');
 return data as T;
}
export async function studentLogin(auth:Auth,code:string){
 const {customToken}=await accountRequest<{customToken:string}>({action:'login',code});
 return signInWithCustomToken(auth,customToken);
}
