import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { content, enquiries } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import manifest from "@/content/github-cms.json";
import {parseCms} from "@/lib/github-cms";
const githubContent=()=>parseCms(manifest).entries;
// Never trust identity headers or access storage in a public preview.
export function publicPreview(){return env.FOUNDATION_PUBLIC_PREVIEW==="1" || !env.DB || !env.BUCKET;}
export function bucket(){ if(!env.BUCKET)throw new Error("Storage unavailable"); return env.BUCKET; }
export async function admin(){
  if(publicPreview())return null;
  const user=await getChatGPTUser();
  const allowed=(env.ADMIN_EMAILS || "").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
  return user && allowed.includes(user.email.toLowerCase()) ? user:null;
}
export async function adminState(){
 if(publicPreview())return {user:null,configured:false,authorized:false};
 const user=await getChatGPTUser();
 const configured=Boolean((env.ADMIN_EMAILS||"").trim());
 return {user,configured,authorized: Boolean(user && (env.ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).includes(user.email.toLowerCase()))};
}
export async function published(kind:"gallery"|"blog"){
 if(publicPreview())return githubContent().filter(x=>x.kind===kind).sort((a,b)=>b.created.localeCompare(a.created)).slice(0,100);
 return getDb().select().from(content).where(and(eq(content.kind,kind),eq(content.status,"published"))).orderBy(desc(content.created)).limit(100);
}
export async function entry(id:string){if(publicPreview())return githubContent().find(x=>x.id===id);return (await getDb().select().from(content).where(eq(content.id,id)).limit(1))[0];}
export async function adminData(){return {entries:await getDb().select().from(content).orderBy(desc(content.updated)).limit(500),enquiries:await getDb().select().from(enquiries).orderBy(desc(enquiries.created)).limit(500)};}
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
export function sameOrigin(req:Request){
 const origin=req.headers.get("origin");
 return (!origin || origin===new URL(req.url).origin) && req.headers.get("sec-fetch-site")!=="cross-site";
}
