import {entry,bucket,admin} from "@/lib/foundation-server";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(!await admin())return new Response("Forbidden",{status:403,headers:{"Cache-Control":"no-store"}});
 const p=await entry((await params).id);if(!p||p.kind!=="document"||!p.asset)return new Response("Not found",{status:404});const obj=await bucket().get(p.asset);if(!obj)return new Response("Not found",{status:404});
 return new Response(obj.body as unknown as BodyInit,{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(p.filename||p.title+".pdf"),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
}
