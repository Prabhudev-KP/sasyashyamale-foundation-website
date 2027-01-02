import {z} from "zod";

export const CMS_REPO = "Prabhudev-KP/sasyashyamale-foundation-website";
export const CMS_BRANCH = "main";
export const CMS_CONTENT_PATH = "content/github-cms.json";
export const CMS_MAX_IMAGE = 8 * 1024 * 1024;
const CMS_MAX_JSON = 700_000;
const assetPattern = /^\/cms\/media\/cms-[a-f0-9-]{36}-[a-f0-9-]{36}\.(jpg|png|webp)$/;
export const cmsEntrySchema = z.object({
 id:z.string().regex(/^cms-[a-f0-9-]{36}$/),
 kind:z.enum(["gallery","blog"]),
 title:z.string().trim().min(1).max(160),
 category:z.enum(["Education","Community Development","Social Welfare","Environment","Foundation update"]),
 summary:z.string().trim().max(500),
 body:z.string().trim().max(40000),
 alt:z.string().trim().max(220),
 asset:z.string().refine(s=>s===""||assetPattern.test(s)),
 mime:z.enum(["","image/jpeg","image/png","image/webp"]),
 filename:z.string().max(200),
 size:z.number().int().min(0).max(CMS_MAX_IMAGE),
 status:z.literal("published"),
 created:z.string().datetime(),
 updated:z.string().datetime(),
}).strict().superRefine((e,ctx)=>{
 if(e.kind==="gallery"&&(!e.asset||!e.alt))ctx.addIssue({code:"custom",message:"A gallery photo and description are required."});
 if(e.kind==="blog"&&(!e.body||!e.summary))ctx.addIssue({code:"custom",message:"A blog summary and article are required."});
 if(e.asset&&(!e.alt||!e.mime||!e.filename||!e.size))ctx.addIssue({code:"custom",message:"Complete the image description."});
 if(e.asset&&(!e.asset.startsWith("/cms/media/"+e.id+"-")||({jpg:"image/jpeg",png:"image/png",webp:"image/webp"} as Record<string,string>)[e.asset.split(".").at(-1)!]!==e.mime))ctx.addIssue({code:"custom",message:"Invalid media reference."});
 if(!e.asset&&(e.mime||e.filename||e.size))ctx.addIssue({code:"custom",message:"Invalid empty media record."});
});
export const cmsSchema = z.object({version:z.literal(1),entries:z.array(cmsEntrySchema).max(150)}).strict().superRefine((d,ctx)=>{
 if(new Set(d.entries.map(e=>e.id)).size!==d.entries.length)ctx.addIssue({code:"custom",message:"Duplicate content ID."});
 if(new TextEncoder().encode(JSON.stringify(d)).length>CMS_MAX_JSON)ctx.addIssue({code:"custom",message:"Content file is full. Split or migrate records before adding more."});
});
export type CmsEntry=z.infer<typeof cmsEntrySchema>;
export type CmsData=z.infer<typeof cmsSchema>;
export type CmsSnapshot={head:string;tree:string;data:CmsData};
export type CmsImage={path:string;mime:"image/jpeg"|"image/png"|"image/webp";filename:string;size:number;base64:string;preview:string};
export function mediaUrl(record:{id:string;asset:string}){
 return assetPattern.test(record.asset)?record.asset:"/api/media/"+encodeURIComponent(record.id);
}
export function parseCms(data:unknown):CmsData {
 const result=cmsSchema.safeParse(data);
 if(!result.success)throw new Error(result.error.issues[0]?.message||"Invalid content file.");
 return result.data;
}
function toBase64(bytes:Uint8Array){
 let result="";
 for(let i=0;i<bytes.length;i+=0x8000)result+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 return btoa(result);
}
function fromBase64(value:string){
 const bytes=Uint8Array.from(atob(value.replace(/\s/g,"")),c=>c.charCodeAt(0));
 return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
}
export async function inspectImage(file:File,id:string):Promise<CmsImage>{
 if(!file.size||file.size>CMS_MAX_IMAGE)throw new Error("Choose an image up to 8 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 let mime:CmsImage["mime"],extension:string;
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255){mime="image/jpeg";extension="jpg";}
 else if([137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)){mime="image/png";extension="png";}
 else if(String.fromCharCode(...bytes.subarray(0,4))==="RIFF"&&String.fromCharCode(...bytes.subarray(8,12))==="WEBP"){mime="image/webp";extension="webp";}
 else throw new Error("Only actual JPEG, PNG and WebP images are allowed.");
 const base64=toBase64(bytes);
 return {path:"/cms/media/"+id+"-"+crypto.randomUUID()+"."+extension,mime,filename:file.name.slice(0,200),size:file.size,base64,preview:"data:"+mime+";base64,"+base64};
}

// All write requests go directly from the browser to GitHub; no application server
// stores the user's token. A non-forced ref update prevents overwriting newer commits.
export class GithubCms {
 private readonly token:string;
 private readonly request:typeof fetch;
 constructor(token:string,request:typeof fetch=fetch){this.token=token;this.request=request;}
 private async api<T>(path:string,method="GET",body?:unknown):Promise<T>{
  const response=await this.request("https://api.github.com/repos/"+CMS_REPO+path,{
   method,headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+this.token,...(body?{"Content-Type":"application/json"}:{})},
   ...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",credentials:"omit",
  });
  if(!response.ok){
   if(response.status===401||response.status===403)throw new Error("GitHub refused access. Check the token and repository Contents: read/write permission.");
   if(response.status===409||response.status===422)throw new Error("GitHub rejected the change. Reconnect to load the latest version and try again.");
   if(response.status===404)throw new Error("The target repository, branch or content file is unavailable.");
   throw new Error("GitHub request failed ("+response.status+"). Please try again.");
  }
  return await response.json() as T;
 }
 async load():Promise<CmsSnapshot>{
  const ref=await this.api<{object:{sha:string}}>("/git/ref/heads/"+CMS_BRANCH);
  const head=ref.object.sha;
  const commit=await this.api<{tree:{sha:string}}>("/git/commits/"+head);
  const manifest=await this.api<{encoding:string;content:string}>("/contents/"+CMS_CONTENT_PATH+"?ref="+head);
  if(manifest.encoding!=="base64"||!manifest.content)throw new Error("Unable to read the content manifest.");
  return {head,tree:commit.tree.sha,data:parseCms(JSON.parse(fromBase64(manifest.content)))};
 }
 async save(snapshot:CmsSnapshot,next:CmsData,image?:CmsImage,removedAsset?:string):Promise<CmsSnapshot>{
  const data=parseCms(next);
  const ref=await this.api<{object:{sha:string}}>("/git/ref/heads/"+CMS_BRANCH);
  if(ref.object.sha!==snapshot.head)throw new Error("The repository changed. Reconnect to get the latest content before saving.");
  const treeEntries:Array<{path:string;mode:"100644";type:"blob";content?:string;sha?:string|null}>=[
   {path:CMS_CONTENT_PATH,mode:"100644",type:"blob",content:JSON.stringify(data,null,2)+"\n"}
  ];
  if(image){
   if(!assetPattern.test(image.path)||!data.entries.some(e=>e.asset===image.path))throw new Error("Invalid image path.");
   const blob=await this.api<{sha:string}>("/git/blobs","POST",{content:image.base64,encoding:"base64"});
   treeEntries.push({path:"public"+image.path,mode:"100644",type:"blob",sha:blob.sha});
  }
  if(removedAsset&&assetPattern.test(removedAsset)&&snapshot.data.entries.some(e=>e.asset===removedAsset)&&!data.entries.some(e=>e.asset===removedAsset)){
   treeEntries.push({path:"public"+removedAsset,mode:"100644",type:"blob",sha:null});
  }
  const tree=await this.api<{sha:string}>("/git/trees","POST",{base_tree:snapshot.tree,tree:treeEntries});
  const commit=await this.api<{sha:string}>("/git/commits","POST",{message:"Update public website content (CMS)",tree:tree.sha,parents:[snapshot.head]});
  await this.api("/git/refs/heads/"+CMS_BRANCH,"PATCH",{sha:commit.sha,force:false});
  return {head:commit.sha,tree:tree.sha,data};
 }
}
