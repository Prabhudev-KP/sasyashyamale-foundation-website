import {getDb} from "@/db";import {enquiries} from "@/db/schema";import {json,sameOrigin,publicPreview} from "@/lib/foundation-server";import {topics} from "@/lib/foundation";
export const dynamic="force-dynamic";
export async function POST(req:Request){
 if(publicPreview())return json({error:"Enquiries are disabled in this test deployment. No data was saved."},503);
 if(!sameOrigin(req))return json({error:"Request denied."},403);
 try{if(Number(req.headers.get("content-length")||0)>16000)return json({error:"Message is too large."},413);const form=await req.formData();const s=(k:string)=>String(form.get(k)||"").trim();if(s("website"))return json({ok:true});const name=s("name"),email=s("email").toLowerCase(),topic=s("topic"),message=s("message");
 if(!name||name.length>100||!/^\S+@\S+\.\S+$/.test(email)||email.length>200||!topics.includes(topic)||!message||message.length>3000)return json({error:"Please check all fields."},400);
 await getDb().insert(enquiries).values({id:crypto.randomUUID(),name,email,topic,message,created:new Date().toISOString()});return json({ok:true},201);
 }catch{return json({error:"Enquiry could not be saved. Please email us directly."},503)}
}
