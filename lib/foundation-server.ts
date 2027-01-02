import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { content, enquiries } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import {kvMode,listKvEntries,getKvEntry} from "@/lib/kv-cms";
// Never trust identity headers or access storage in a public preview.
export function publicPreview(){return env.FOUNDATION_PUBLIC_PREVIEW==="1" || !env.DB || !env.BUCKET;}
export function databaseAdminEnabled(){return !publicPreview()&&env.FOUNDATION_DATABASE_ADMIN==="1";}
export function bucket(){ if(!env.BUCKET)throw new Error("Storage unavailable"); return env.BUCKET; }
export async function admin(){
  if(!databaseAdminEnabled())return null;
  const user=await getChatGPTUser();
  const allowed=(env.ADMIN_EMAILS || "").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
  return user && allowed.includes(user.email.toLowerCase()) ? user:null;
}
export async function adminState(){
 if(!databaseAdminEnabled())return {user:null,configured:false,authorized:false};
 const user=await getChatGPTUser();
 const configured=Boolean((env.ADMIN_EMAILS||"").trim());
 return {user,configured,authorized: Boolean(user && (env.ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).includes(user.email.toLowerCase()))};
}
export async function published(kind:"gallery"|"blog"){
 if(kvMode())return listKvEntries(kind,true);
 if(publicPreview())return [];
 return getDb().select().from(content).where(and(eq(content.kind,kind),eq(content.status,"published"))).orderBy(desc(content.created)).limit(100);
}
export async function entry(id:string){if(kvMode())return (await getKvEntry(id))??undefined;if(publicPreview())return undefined;return (await getDb().select().from(content).where(eq(content.id,id)).limit(1))[0];}
export async function adminData(){return {entries:await getDb().select().from(content).orderBy(desc(content.updated)).limit(500),enquiries:await getDb().select().from(enquiries).orderBy(desc(enquiries.created)).limit(500)};}
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
export function sameOrigin(req:Request){
 const origin=req.headers.get("origin");
 return (!origin || origin===new URL(req.url).origin) && req.headers.get("sec-fetch-site")!=="cross-site";
}
