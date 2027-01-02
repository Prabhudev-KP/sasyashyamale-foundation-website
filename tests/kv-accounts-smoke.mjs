// Compiled Worker tests. Email is intercepted by Miniflare, never sent externally.
import {Miniflare} from "miniflare";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {createHmac,randomBytes,randomInt} from "node:crypto";
const root=path.resolve("dist/server");
const cfg=JSON.parse(await fs.readFile(path.join(root,"wrangler.json"),"utf8"));
const modules=["index.js",...(await fs.readdir(root,{recursive:true})).filter(f=>f.endsWith(".js")&&f!=="index.js")].map(f=>({type:"ESModule",path:path.join(root,f)}));
const key=randomBytes(32),ownerPassword=randomInt(0,10_000_000_000).toString().padStart(10,"0"),owner="owner@example.invalid",editor="editor@example.invalid";
const verifier=createHmac("sha256",key).update("cms-password:"+ownerPassword).digest("base64url");
const emails=[];
const mf=new Miniflare({modules,modulesRoot:root,compatibilityDate:cfg.compatibility_date,compatibilityFlags:cfg.compatibility_flags,kvNamespaces:["CMS_KV"],ratelimits:{CMS_LOGIN_LIMITER:{simple:{limit:50,period:60}}},bindings:{...cfg.vars,CMS_ADMIN_EMAIL:owner,CMS_AUTH_KEY:key.toString("base64url"),CMS_PASSWORD_VERIFIER:verifier,CMS_EMAIL_API_KEY:"test-key",CMS_EMAIL_FROM:"Test <mail@example.invalid>"},outboundService:async req=>{
 assert.equal(req.url,"https://api.resend.com/emails");assert.equal(req.headers.get("authorization"),"Bearer test-key");emails.push(await req.json());return new Response(JSON.stringify({id:"mock"}),{headers:{"content-type":"application/json"}});
}});
const origin="http://localhost";
let ownerCookie="",editorCookie="";
const wait=()=>new Promise(r=>setTimeout(r,1100));
async function check(route,status,init={}){
 const r=await mf.dispatchFetch(origin+route,init);
 if(r.status!==status)throw Error(route+" expected "+status+" got "+r.status+" "+(await r.text()).slice(0,180));
 console.log(r.status,route);return r;
}
async function post(action,data,status=200,cookie=""){
 const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);
 const req=new Request(origin,{method:"POST",body:f});
 return check("/api/cms/"+action,status,{method:"POST",headers:{"content-type":req.headers.get("content-type"),origin,cookie},body:Buffer.from(await req.arrayBuffer())});
}
async function login(email,password){const r=await post("login",{email,password});return r.headers.get("set-cookie").split(";")[0];}
const longPassword=()=>randomBytes(24).toString("base64url");
try{
 ownerCookie=await login(owner,ownerPassword);
 const page=await check("/admin",200,{headers:{cookie:ownerCookie}});assert.match(await page.text(),/Super Admin/);
 await check("/api/cms/accounts",401);
 await post("account-create",{email:owner,currentPassword:ownerPassword},400,ownerCookie);
 const create=await (await post("account-create",{email:editor,currentPassword:ownerPassword},200,ownerCookie)).json();
 assert.equal(create.account.email,editor);assert.equal(create.account.mustChange,true);assert.equal(typeof create.temporaryPassword,"string");
 const listed=await (await check("/api/cms/accounts",200,{headers:{cookie:ownerCookie}})).json();
 assert.deepEqual(Object.keys(listed.accounts[0]).sort(),["disabled","email","mustChange","temporaryExpires","updated"]);
 editorCookie=await login(editor,create.temporaryPassword);
 assert.match(await (await check("/admin",200,{headers:{cookie:editorCookie}})).text(),/Change your temporary password/);
 await check("/api/cms/data",403,{headers:{cookie:editorCookie}});
 await post("account-create",{email:"attacker@example.invalid",currentPassword:create.temporaryPassword},403,editorCookie);
 const editorPassword=longPassword();
 await wait();
 await post("change-password",{currentPassword:create.temporaryPassword,newPassword:editorPassword},200,editorCookie);
 await check("/api/cms/data",401,{headers:{cookie:editorCookie}});
 await post("login",{email:editor,password:create.temporaryPassword},401);
 editorCookie=await login(editor,editorPassword);
 await check("/api/cms/accounts",403,{headers:{cookie:editorCookie}});
 await post("account-disable",{email:owner,currentPassword:editorPassword},403,editorCookie);
 await post("save",{kind:"blog",title:"Editor QA post",category:"Foundation update",summary:"Test summary",body:"Test body",status:"published"},200,editorCookie);
 await check("/blog",200);
 await post("request-recovery",{email:"unknown@example.invalid"});
 assert.equal(emails.length,0);
 await post("request-recovery",{email:editor});assert.equal(emails.length,1);assert.deepEqual(emails[0].to,[editor]);
 const recoveryCode=emails[0].text.match(/[A-Za-z0-9_-]{43}/)[0];
 const resetPassword=longPassword();
 await post("complete-recovery",{email:editor,code:"a".repeat(43),newPassword:resetPassword},400);
 await wait();await post("complete-recovery",{email:editor,code:recoveryCode,newPassword:resetPassword});
 await check("/api/cms/data",401,{headers:{cookie:editorCookie}});
 await post("complete-recovery",{email:editor,code:recoveryCode,newPassword:longPassword()},400);
 await post("login",{email:editor,password:editorPassword},401);
 editorCookie=await login(editor,resetPassword);
 await wait();await post("revoke-sessions",{currentPassword:resetPassword},200,editorCookie);
 await check("/api/cms/data",401,{headers:{cookie:editorCookie}});
 editorCookie=await login(editor,resetPassword);
 await wait();await post("account-disable",{email:editor,currentPassword:ownerPassword},200,ownerCookie);
 await check("/api/cms/data",401,{headers:{cookie:editorCookie}});
 await post("login",{email:editor,password:resetPassword},401);
 await post("request-recovery",{email:editor});assert.equal(emails.length,1);
 await wait();const reset=await (await post("account-reset",{email:editor,currentPassword:ownerPassword},200,ownerCookie)).json();assert.equal(reset.account.disabled,false);
 editorCookie=await login(editor,reset.temporaryPassword);
 await check("/api/cms/data",403,{headers:{cookie:editorCookie}});
 const ownerNew=longPassword();await post("change-password",{currentPassword:ownerPassword,newPassword:ownerNew},200,ownerCookie);
 await check("/api/cms/accounts",401,{headers:{cookie:ownerCookie}});
 await post("login",{email:owner,password:ownerPassword},401);
 ownerCookie=await login(owner,ownerNew);
 await check("/api/cms/accounts",200,{headers:{cookie:ownerCookie}});
 console.log("PASS: owner bootstrap, delegated roles, forced first password change, password rotation, cross-role protection, mocked email recovery, replay rejection, disable/restore and session revocation.");
}finally{await mf.dispose();}
