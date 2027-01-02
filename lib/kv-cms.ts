import {env} from "cloudflare:workers";
import {z} from "zod";

export const MAX_IMAGE=8*1024*1024;
const PREFIX="cms:entry:";
const idPattern=/^kv-(gallery|blog)-[a-f0-9-]{36}$/;
const mediaPattern=/^cms:media:kv-(gallery|blog)-[a-f0-9-]{36}:[a-f0-9-]{36}$/;
const schema=z.object({
 id:z.string().regex(idPattern),kind:z.enum(["gallery","blog"]),
 title:z.string().trim().min(1).max(160),
 category:z.enum(["Education","Community Development","Social Welfare","Environment","Foundation update"]),
 summary:z.string().trim().max(500),body:z.string().trim().max(40000),alt:z.string().trim().max(220),
 asset:z.string().refine(v=>!v||mediaPattern.test(v)),mime:z.enum(["","image/jpeg","image/png","image/webp"]),
 filename:z.string().max(200),size:z.number().int().min(0).max(MAX_IMAGE),
 status:z.enum(["draft","published"]),created:z.string().datetime(),updated:z.string().datetime(),
}).strict().superRefine((e,ctx)=>{
 if(!e.id.startsWith("kv-"+e.kind+"-"))ctx.addIssue({code:"custom",message:"Invalid record ID."});
 if(e.kind==="gallery"&&(!e.asset||!e.alt))ctx.addIssue({code:"custom",message:"A gallery photo and its description are required."});
 if(e.kind==="blog"&&(!e.body||!e.summary))ctx.addIssue({code:"custom",message:"An article summary and body are required."});
 if(e.asset&&(!e.asset.startsWith("cms:media:"+e.id+":")||!e.alt||!e.mime||!e.filename||!e.size))ctx.addIssue({code:"custom",message:"Complete the image description."});
 if(!e.asset&&(e.mime||e.filename||e.size))ctx.addIssue({code:"custom",message:"Invalid empty media record."});
});
export type KvEntry=z.infer<typeof schema>;
export type KvData={entries:KvEntry[]};
type EntryMetadata={status:KvEntry["status"];created:string;updated:string};
export class CmsError extends Error{constructor(public readonly status:number,message:string){super(message);}}
export function kvMode(){return env.FOUNDATION_KV_CMS==="1";}
export function kvAvailable(){return kvMode()&&Boolean(env.CMS_KV)&&!env.DB&&!env.BUCKET;}
function store(){if(!kvAvailable())throw new CmsError(503,"Content storage has not been configured.");return env.CMS_KV!;}
function key(id:string){return PREFIX+id;}
function parseEntry(data:unknown):KvEntry|null{const parsed=schema.safeParse(data);return parsed.success?parsed.data:null;}
export async function getKvEntry(id:string):Promise<KvEntry|null>{
 if(!idPattern.test(id)||!kvAvailable())return null;
 return parseEntry(await store().get(key(id),"json"));
}
export async function listKvEntries(kind?:"gallery"|"blog",publishedOnly=false):Promise<KvEntry[]>{
 if(!kvAvailable())return [];
 const ns=store();
 const prefix=PREFIX+(kind?"kv-"+kind+"-":"");
 // One list per kind and batched reads. Each entry is an independent key;
 // never rewrite a global manifest when a different article changes.
 const entries=await ns.list<EntryMetadata>({prefix,limit:1000});
 const selected=entries.keys.filter(x=>!publishedOnly||x.metadata?.status==="published")
    .sort((a,b)=>(b.metadata?.created||"").localeCompare(a.metadata?.created||""))
    .slice(0,publishedOnly?100:500);
 const records:KvEntry[]=[];
 for(let offset=0;offset<selected.length;offset+=100){
  const values=await ns.get(selected.slice(offset,offset+100).map(x=>x.name),"json");
  for(const value of values.values()){const record=parseEntry(value);if(record&&(!kind||record.kind===kind)&&(!publishedOnly||record.status==="published"))records.push(record);}
 }
 return records.sort((a,b)=>b.created.localeCompare(a.created));
}
async function imageData(file:File,id:string){
 if(!file.size||file.size>MAX_IMAGE)throw new CmsError(413,"Choose an image up to 8 MB.");
 const buffer=await file.arrayBuffer(),b=new Uint8Array(buffer);
 let mime:KvEntry["mime"];
 if(b[0]===255&&b[1]===216&&b[2]===255)mime="image/jpeg";
 else if([137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))mime="image/png";
 else if(String.fromCharCode(...b.subarray(0,4))==="RIFF"&&String.fromCharCode(...b.subarray(8,12))==="WEBP")mime="image/webp";
 else throw new CmsError(400,"Only actual JPEG, PNG and WebP images are allowed.");
 return {buffer,asset:"cms:media:"+id+":"+crypto.randomUUID(),mime,filename:file.name.slice(0,200)||"image",size:file.size};
}
export async function saveKvEntry(form:FormData):Promise<KvEntry>{
 const ns=store(),s=(name:string)=>String(form.get(name)||"").trim();
 const kind=s("kind");
 if(kind!=="gallery"&&kind!=="blog")throw new CmsError(400,"Choose gallery or blog content.");
 const previousId=s("id");
 const previous=previousId?await getKvEntry(previousId):null;
 if(previousId&&!previous)throw new CmsError(404,"Record not found.");
 if(previous&&(previous.kind!==kind||s("expectedUpdated")!==previous.updated))throw new CmsError(409,"Content changed. Refresh the record before saving.");
 const id=previous?.id||"kv-"+kind+"-"+crypto.randomUUID();
 const file=form.get("file");
 const image=file instanceof File&&file.size?await imageData(file,id):null;
 const now=new Date().toISOString();
 const result=schema.safeParse({
  id,kind,title:s("title"),category:s("category"),summary:s("summary"),body:kind==="blog"?s("body"):"",alt:s("alt"),
  asset:image?.asset||previous?.asset||"",mime:image?.mime||previous?.mime||"",
  filename:image?.filename||previous?.filename||"",size:image?.size||previous?.size||0,
  status:s("status"),created:previous?.created||now,updated:now
 });
 if(!result.success)throw new CmsError(400,result.error.issues[0]?.message||"Check the content fields.");
 const record=result.data;
 if(image)await ns.put(image.asset,image.buffer);
 try{await ns.put(key(id),JSON.stringify(record),{metadata:{created:record.created,updated:record.updated,status:record.status}});}
 catch(error){if(image)try{await ns.delete(image.asset);}catch{}throw error;}
 if(image&&previous?.asset)try{await ns.delete(previous.asset);}catch{/* New record is already saved; old asset may be cleaned manually. */}
 return record;
}
export async function deleteKvEntry(id:string,expectedUpdated:string){
 const previous=await getKvEntry(id);
 if(!previous)throw new CmsError(404,"Record not found.");
 if(expectedUpdated!==previous.updated)throw new CmsError(409,"Content changed. Refresh before deleting.");
 const ns=store();
 await ns.delete(key(id));
 if(previous.asset)try{await ns.delete(previous.asset);}catch{/* Record is deleted; old image is no longer accessible by ID. */}
}
export async function readKvImage(record:KvEntry){
 return record.asset&&mediaPattern.test(record.asset)?store().get(record.asset,"arrayBuffer"):null;
}
