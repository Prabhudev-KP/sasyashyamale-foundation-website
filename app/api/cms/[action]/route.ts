import {env} from "cloudflare:workers";
import {CmsError,MAX_IMAGE,listKvEntries,saveKvEntry,deleteKvEntry} from "@/lib/kv-cms";
import {cmsConfigured,cmsIdentity,cmsLogin,cmsLogout,sessionCookie,strictSameOrigin,changeCmsPassword,revokeCmsSessions,listCmsAccounts,manageCmsAccount,requestCmsRecovery,completeCmsRecovery} from "@/lib/kv-auth";
export const dynamic="force-dynamic";

const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
function json(data:unknown,status=200,extra:Record<string,string>={}){
 return Response.json(data,{status,headers:{...headers,...extra}});
}
async function boundedForm(req:Request,max:number):Promise<FormData>{
 const contentType=req.headers.get("content-type")||"";
 if(!/^multipart\/form-data;|^application\/x-www-form-urlencoded(?:;|$)/i.test(contentType))throw new CmsError(415,"Unsupported form type.");
 if(Number(req.headers.get("content-length")||0)>max)throw new CmsError(413,"Request is too large.");
 if(!req.body)throw new CmsError(400,"Missing form data.");
 const reader=req.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new CmsError(413,"Request is too large.");}chunks.push(value);}
 const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}
 try{return await new Response(body,{headers:{"Content-Type":contentType}}).formData();}
 catch{throw new CmsError(400,"Invalid form data.");}
}
function s(f:FormData,k:string){return String(f.get(k)||"");}
function errorResponse(e:unknown){return e instanceof CmsError?json({error:e.message},e.status):json({error:"Storage is temporarily unavailable. Try again shortly."},503);}
export async function GET(req:Request,{params}:{params:Promise<{action:string}>}){
 const action=(await params).action;
 if(action!=="data"&&action!=="accounts")return json({error:"Not found."},404);
 if(!cmsConfigured())return json({error:"Administrator access has not been configured."},503);
 const raw=req.headers.get("cookie"),user=await cmsIdentity(raw);
 if(!user)return json({error:"Sign in required."},401);
 if(user.mustChange)return json({error:"Change your temporary password first."},403);
 try{return action==="accounts"?json({accounts:await listCmsAccounts(raw)}):json({entries:await listKvEntries()});}catch(e){return errorResponse(e);}
}
export async function POST(req:Request,{params}:{params:Promise<{action:string}>}){
 const action=(await params).action;
 if(!strictSameOrigin(req))return json({error:"Request denied."},403);
 if(!cmsConfigured())return json({error:"Administrator access has not been configured."},503);
 try{
  if(action==="request-recovery"||action==="complete-recovery"){
   const form=await boundedForm(req,4096);
   if(action==="request-recovery"){
    await requestCmsRecovery(s(form,"email"));
    return json({ok:true});
   }
   await completeCmsRecovery(s(form,"email"),s(form,"code").trim(),s(form,"newPassword"));
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,null)});
  }
  if(action==="login"){
   // Global per-location limit protects all accounts against account-name spraying.
   if(!(await env.CMS_LOGIN_LIMITER!.limit({key:"sasya-cms-login"})).success)return json({error:"Too many sign-in attempts. Try again in a minute."},429,{"Retry-After":"60"});
   const form=await boundedForm(req,4096),email=s(form,"email"),password=s(form,"password");
   if(email.length>200||password.length>128)return json({error:"Invalid email or password."},401);
   const token=await cmsLogin(email,password);
   if(!token)return json({error:"Invalid email or password."},401);
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,token)});
  }
  if(action==="logout"){
   await cmsLogout(req.headers.get("cookie"));
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,null)});
  }
  const raw=req.headers.get("cookie"),user=await cmsIdentity(raw);
  if(!user)return json({error:"Sign in required."},401);
  if(action==="change-password"||action==="revoke-sessions"){
   const f=await boundedForm(req,4096);
   if(action==="change-password")await changeCmsPassword(raw,s(f,"currentPassword"),s(f,"newPassword"));
   else await revokeCmsSessions(raw,s(f,"currentPassword"));
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,null)});
  }
  if(user.mustChange)return json({error:"Change your temporary password first."},403);
  if(action==="account-create"||action==="account-reset"||action==="account-disable"){
   if(user.role!=="owner")return json({error:"Owner access required."},403);
   const f=await boundedForm(req,4096);
   const op=action==="account-create"?"create":action==="account-reset"?"reset":"disable";
   return json(await manageCmsAccount(raw,op,s(f,"email"),s(f,"currentPassword")));
  }
  if(action==="save"){
   const record=await saveKvEntry(await boundedForm(req,MAX_IMAGE+128*1024));
   return json({record});
  }
  if(action==="delete"){
   const f=await boundedForm(req,4096);
   await deleteKvEntry(s(f,"id"),s(f,"expectedUpdated"));
   return json({ok:true});
  }
  return json({error:"Not found."},404);
 }catch(e){return errorResponse(e);}
}
