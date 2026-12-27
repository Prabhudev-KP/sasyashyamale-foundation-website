import {admin,adminData,entry,bucket,json,sameOrigin} from "@/lib/foundation-server";
import {getDb} from "@/db";import {content,enquiries} from "@/db/schema";import {eq} from "drizzle-orm";import {categories} from "@/lib/foundation";
export const dynamic="force-dynamic";
type Kind="gallery"|"blog"|"document";
const imageTypes=["image/jpeg","image/png","image/webp"];
const validImage=(b:Uint8Array,type:string)=> type==="image/jpeg"?b[0]===255&&b[1]===216&&b[2]===255:type==="image/png"?b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71:type==="image/webp"?String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP":false;
export async function GET(_req:Request,{params}:{params:Promise<{action:string}>}){
 if(!await admin())return json({error:"Admin access required."},403);if((await params).action!=="data")return json({error:"Not found."},404);return json(await adminData());
}
export async function POST(req:Request,{params}:{params:Promise<{action:string}>}){
 if(!await admin())return json({error:"Admin access required."},403);if(!sameOrigin(req))return json({error:"Request denied."},403);
 if(Number(req.headers.get("content-length")||0)>22*1024*1024)return json({error:"Upload too large."},413);
 const {action}=await params;
 try {
  const data=await req.formData();const s=(key:string)=>String(data.get(key)||"").trim();const db=getDb();
  if(action==="enquiry"){const id=s("id"),status=s("status");if(!["new","addressed"].includes(status))return json({error:"Invalid status."},400);await db.update(enquiries).set({status:status as "new"|"addressed"}).where(eq(enquiries.id,id));return json({ok:true});}
  if(action==="delete-enquiry"){await db.delete(enquiries).where(eq(enquiries.id,s("id")));return json({ok:true});}
  if(action==="delete"){const old=await entry(s("id"));if(!old)return json({error:"Not found."},404);await db.delete(content).where(eq(content.id,old.id));if(old.asset)await bucket().delete(old.asset);return json({ok:true});}
  if(action!=="save")return json({error:"Not found."},404);
  const kind=s("kind") as Kind;const title=s("title");const id=s("id");const previous=id?await entry(id):undefined;
  if(!["gallery","blog","document"].includes(kind)||!title||title.length>160||id&&(!previous||previous.kind!==kind))return json({error:"Invalid item."},400);
  const category=s("category"),summary=s("summary"),body=s("body"),alt=s("alt");
  if(category.length>80||summary.length>500||body.length>40000||alt.length>220)return json({error:"Some fields exceed their maximum length."},400);
  if(kind==="gallery"&&(!categories.includes(category as typeof categories[number])||!alt))return json({error:"Choose a category and add descriptive alt text."},400);
  if(kind==="blog"&&(!body||!summary))return json({error:"Add an article body and summary."},400);
  const status=kind==="document"?"private":s("status")==="published"?"published":"draft";
  const file=data.get("file");let asset=previous?.asset||"",mime=previous?.mime||"",filename=previous?.filename||"",size=previous?.size||0;let uploaded="";
  if(file instanceof File && file.size>0){
   const isDoc=kind==="document";const max=(isDoc?20:8)*1024*1024;
   if(file.size>max)return json({error:isDoc?"PDFs must be under 20 MB.":"Images must be under 8 MB."},400);
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(isDoc?(file.type!=="application/pdf"||String.fromCharCode(...bytes.slice(0,5))!=="%PDF-"):(!imageTypes.includes(file.type)||!validImage(bytes,file.type)))return json({error:isDoc?"Upload a valid PDF.":"Upload a valid JPEG, PNG or WebP image."},400);
   filename=file.name.slice(0,200).replace(/[\r\n]/g,"");mime=file.type;size=file.size;
   uploaded=(isDoc?"private/":"media/")+crypto.randomUUID();await bucket().put(uploaded,bytes,{httpMetadata:{contentType:mime}});asset=uploaded;
  }
  if(kind!=="blog"&&!asset)return json({error:"Select a file to upload."},400);
  if(kind==="blog"&&asset&&!alt){if(uploaded)await bucket().delete(uploaded);return json({error:"Add descriptive alt text for the cover image."},400);}
  const now=new Date().toISOString();
  const values={id:previous?.id||crypto.randomUUID(),kind,title,category:kind==="document"?"":category,summary:kind==="document"?"":summary,body:kind==="blog"?body:"",alt:kind==="document"?"":alt,asset,mime,filename,size,status:status as "private"|"published"|"draft",created:previous?.created||now,updated:now};
  try{if(previous)await db.update(content).set(values).where(eq(content.id,previous.id));else await db.insert(content).values(values);}catch(error){if(uploaded)await bucket().delete(uploaded);throw error;}
  if(uploaded&&previous?.asset)await bucket().delete(previous.asset);
  return json({ok:true,id:values.id});
 }catch{return json({error:"Unable to save. Please try again."},500);}
}
