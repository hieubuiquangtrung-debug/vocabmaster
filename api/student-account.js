import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import {isIP} from 'node:net';
import {validCode,normalizeStudentCode,resolveAccount} from '../server/student-roster-login.js';
function services(){
 const service=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}');
 const app=getApps()[0]||initializeApp({credential:cert(service)});
 return {db:getFirestore(app),auth:getAuth(app),rateSecret:service.private_key};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Chỉ hỗ trợ POST.'});
 try{
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(b?.action!=='login')return res.status(400).json({error:'Chỉ cần đăng nhập bằng mã học sinh hiện tại.'});
  const code=normalizeStudentCode(b.code);
  if(!validCode(code))return res.status(400).json({error:'Vui lòng nhập mã học sinh hợp lệ.'});
  const {db,auth,rateSecret}=services();
  // Trust the platform-generated IP header only on Vercel. Local dev uses the socket.
  const raw=process.env.VERCEL==='1'?req.headers['x-vercel-forwarded-for']:req.socket?.remoteAddress;
  const ip=typeof raw==='string'&&isIP(raw.trim())?raw.trim():'unknown';
  const outcome=await resolveAccount(db,code,ip,rateSecret,Date.now(),()=>FieldValue.serverTimestamp());
  if(outcome.locked){res.setHeader('Retry-After','900');return res.status(429).json({error:'Quá nhiều lần nhập sai mã từ mạng này. Vui lòng thử lại sau tối đa 15 phút.'});}
  if(!outcome.uid)return res.status(401).json({error:'Mã học sinh không đúng. Kiểm tra lại mã giáo viên đã cấp (chú ý chữ hoa/thường).'});
  return res.status(200).json({customToken:await auth.createCustomToken(outcome.uid,{studentCode:code})});
 }catch(error){console.error('Student account API failed',error?.code||error?.name||'unknown');return res.status(503).json({error:'Máy chủ tài khoản chưa sẵn sàng. Kiểm tra Firebase Admin/Vercel.'});}
}
