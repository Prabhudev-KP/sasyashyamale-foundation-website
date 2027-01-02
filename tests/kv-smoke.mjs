// Exercise the actual compiled Worker with local Cloudflare bindings.
import {Miniflare} from "miniflare";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {createHmac,randomBytes,randomInt} from "node:crypto";

const root=path.resolve("dist/server");
const cfg=JSON.parse(await fs.readFile(path.join(root,"wrangler.json"),"utf8"));
assert.deepEqual(cfg.d1_databases,[]);
assert.deepEqual(cfg.r2_buckets,[]);
assert.equal(cfg.vars.FOUNDATION_KV_CMS,"1");
assert.equal(cfg.kv_namespaces.length,1);
assert.equal(cfg.kv_namespaces[0].binding,"CMS_KV");
assert.equal(cfg.ratelimits[0].name,"CMS_LOGIN_LIMITER");
const modules=["index.js",...(await fs.readdir(root,{recursive:true})).filter(f=>f.endsWith(".js")&&f!=="index.js")].map(f=>({type:"ESModule",path:path.join(root,f)}));
const key=randomBytes(32),password=randomInt(0,10_000_000_000).toString().padStart(10,"0"),email="qa@example.invalid";
const verifier=createHmac("sha256",key).update("cms-password:"+password).digest("base64url");
const mf=new Miniflare({modules,modulesRoot:root,compatibilityDate:cfg.compatibility_date,compatibilityFlags:cfg.compatibility_flags,kvNamespaces:["CMS_KV"],ratelimits:{CMS_LOGIN_LIMITER:{simple:{limit:5,period:60}}},bindings:{...cfg.vars,CMS_ADMIN_EMAIL:email,CMS_AUTH_KEY:key.toString("base64url"),CMS_PASSWORD_VERIFIER:verifier}});
const origin="http://localhost";
const spoof={"oai-authenticated-user-id":"test","oai-authenticated-user-email":email};
let cookie="";
async function check(route,status,init={}){
 const r=await mf.dispatchFetch(origin+route,init);
 if(r.status!==status){const body=await r.text();throw Error(route+" expected "+status+" got "+r.status+": "+body.slice(0,450));}
 console.log(r.status,route);
 return r;
}
const form=(data={})=>{const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);return f;};
const post=async(action,data={},status=200,authenticated=true,override={})=>{
 const req=new Request(origin,{method:"POST",body:data instanceof FormData?data:form(data)});
 return check("/api/cms/"+action,status,{method:"POST",body:Buffer.from(await req.arrayBuffer()),headers:{"content-type":req.headers.get("content-type"),origin,...(authenticated?{cookie}:{}),...override}});
};
const wait=()=>new Promise(r=>setTimeout(r,1100));
try{
 const loginPage=await check("/admin",200);assert.match(await loginPage.text(),/Administrator login/);
 await check("/api/cms/data",401,{headers:spoof});
 await post("save",{},401,false);
 await post("login",{email,password},403,false,{origin:"https://other.invalid"});
 await post("login",{email:"other@example.invalid",password},401,false);
 await post("login",{email,password:"x"},401,false);
 const login=await post("login",{email,password},200,false);
 const set=login.headers.get("set-cookie");assert.match(set,/HttpOnly/);assert.match(set,/SameSite=Strict/);cookie=set.split(";")[0];
 const authorized=await check("/admin",200,{headers:{cookie}});assert.match(await authorized.text(),/Quick actions/);
 const contents=await check("/api/cms/data",200,{headers:{cookie}});assert.deepEqual((await contents.json()).entries,[]);
 const image=await fs.readFile("public/apple-touch-icon.png");
 const photo=new File([image],"test.png",{type:"image/png"});
 const invalid=new File(["not an image"],"fake.png",{type:"image/png"});
 const gallery={kind:"gallery",title:"KV QA gallery photo",category:"Environment",summary:"Test caption",alt:"Test photo",status:"draft"};
 await post("save",{...gallery,file:invalid},400);
 const {record:draft}=await (await post("save",{...gallery,file:photo})).json();
 await check("/api/media/"+draft.id,404);
 const privatePhoto=await check("/api/media/"+draft.id,200,{headers:{cookie}});assert.deepEqual(Buffer.from(await privatePhoto.arrayBuffer()),image);
 assert.doesNotMatch(await (await check("/gallery",200)).text(),/KV QA gallery photo/);
 await wait();
 const {record:published}=await (await post("save",{...gallery,id:draft.id,expectedUpdated:draft.updated,status:"published"})).json();
 assert.equal(published.asset,draft.asset);
 assert.match(await (await check("/gallery",200)).text(),/KV QA gallery photo/);
 const publicImage=await check("/api/media/"+draft.id,200);assert.deepEqual(Buffer.from(await publicImage.arrayBuffer()),image);assert.equal(publicImage.headers.get("content-type"),"image/png");
 await post("save",{...gallery,id:draft.id,expectedUpdated:draft.updated,status:"published"},409);
 const blog={kind:"blog",title:"KV QA blog article",category:"Foundation update",summary:"QA article summary",body:"Original article body.",alt:"",status:"draft"};
 const {record:article}=await (await post("save",blog)).json();
 await check("/blog/"+article.id,404);
 await wait();
 const {record:updated}=await (await post("save",{...blog,id:article.id,expectedUpdated:article.updated,status:"published",body:"Updated article body."})).json();
 assert.match(await (await check("/blog",200)).text(),/KV QA blog article/);
 assert.match(await (await check("/blog/"+article.id,200)).text(),/Updated article body/);
 await wait();
 await post("delete",{id:updated.id,expectedUpdated:updated.updated});
 await check("/blog/"+article.id,404);
 await post("delete",{id:published.id,expectedUpdated:published.updated});
 await check("/api/media/"+published.id,404);
 assert.doesNotMatch(await (await check("/gallery",200)).text(),/KV QA gallery photo/);
 await check("/api/admin/data",403,{headers:{...spoof,cookie}});
 await check("/api/documents/no-doc",403,{headers:{...spoof,cookie}});
 await check("/api/enquiry",503,{method:"POST",headers:{origin}});
 const logout=await post("logout");assert.match(logout.headers.get("set-cookie"),/Max-Age=0/);
 await check("/api/cms/data",401,{headers:{cookie}});
 assert.match(await (await check("/admin",200,{headers:{cookie}})).text(),/Administrator login/);
 // Test a rapid burst, independently of the previous fixed-minute window.
 let throttled=false;
 for(let i=0;i<7;i++){
  const r=await mf.dispatchFetch(origin+"/api/cms/login",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded"},body:"email=qa%40example.invalid&password=x"});
  assert.ok(r.status===401||r.status===429);
  if(r.status===429){throttled=true;console.log("429 /api/cms/login");break;}
 }
 assert.ok(throttled,"The configured limiter must block a rapid login burst.");
 console.log("PASS: server-side login, session revocation, rate limiting, private drafts, real binary KV uploads, publish/edit/delete, no D1/R2 or GitHub writes.");
}finally{await mf.dispose();}
