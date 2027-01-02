import {env} from "cloudflare:workers";
import {CmsError,MAX_IMAGE,listKvEntries,saveKvEntry,deleteKvEntry} from "@/lib/kv-cms";
import {cmsConfigured,cmsSession,cmsLogin,cmsLogout,sessionCookie,strictSameOrigin} from "@/lib/kv-auth";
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
 if(action!=="data")return json({error:"Not found."},404);
 if(!cmsConfigured())return json({error:"Administrator access has not been configured."},503);
 if(!await cmsSession(req.headers.get("cookie")))return json({error:"Sign in required."},401);
 try{return json({entries:await listKvEntries()});}catch(e){return errorResponse(e);}
}
export async function POST(req:Request,{params}:{params:Promise<{action:string}>}){
 const action=(await params).action;
 if(!strictSameOrigin(req))return json({error:"Request denied."},403);
 if(!cmsConfigured())return json({error:"Administrator access has not been configured."},503);
 try{
  if(action==="login"){
   // One approved admin account, so throttle the account independently of the submitted email.
   if(!(await env.CMS_LOGIN_LIMITER!.limit({key:"sasya-cms-login"})).success)return json({error:"Too many sign-in attempts. Try again in a minute."},429,{"Retry-After":"60"});
   const form=await boundedForm(req,4096),email=s(form,"email"),password=s(form,"password");
   if(email.length>200||password.length>100)return json({error:"Invalid email or password."},401);
   const token=await cmsLogin(email,password);
   if(!token)return json({error:"Invalid email or password."},401);
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,token)});
  }
  if(action==="logout"){
   await cmsLogout(req.headers.get("cookie"));
   return json({ok:true},200,{"Set-Cookie":sessionCookie(req,null)});
  }
  if(!await cmsSession(req.headers.get("cookie")))return json({error:"Sign in required."},401);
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
