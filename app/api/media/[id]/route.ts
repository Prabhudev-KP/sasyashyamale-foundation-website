import {entry,bucket,admin,publicPreview} from "@/lib/foundation-server";
import {kvMode,getKvEntry,readKvImage} from "@/lib/kv-cms";
import {cmsSession} from "@/lib/kv-auth";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(kvMode()){
  try{
   const record=await getKvEntry((await params).id);
   if(!record||!record.asset||(record.status!=="published"&&!await cmsSession(_req.headers.get("cookie"))))return new Response("Not found",{status:404});
   const bytes=await readKvImage(record);
   if(!bytes)return new Response("Not found",{status:404});
   return new Response(bytes,{headers:{"Content-Type":record.mime,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
  }catch{return new Response("Media unavailable",{status:503});}
 }
 if(publicPreview())return new Response("Not found",{status:404});
 const p=await entry((await params).id);if(!p||!p.asset||!["gallery","blog"].includes(p.kind)||(p.status!=="published"&&!(await admin())))return new Response("Not found",{status:404});
 const obj=await bucket().get(p.asset);if(!obj)return new Response("Not found",{status:404});
 return new Response(obj.body as unknown as BodyInit,{headers:{"Content-Type":p.mime,"Cache-Control":p.status==="published"?"public, max-age=300":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
}
