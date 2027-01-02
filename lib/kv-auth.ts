import {env} from "cloudflare:workers";
import {kvAvailable} from "@/lib/kv-cms";

const COOKIE="sasya_cms_session";
const SESSION_SECONDS=4*60*60;
const secretPattern=/^[A-Za-z0-9_-]{43}$/;
const encoder=new TextEncoder();
function base64url(raw:Uint8Array){return btoa(String.fromCharCode(...raw)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
function fromBase64(value:string){return Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")+"="),c=>c.charCodeAt(0));}
function config(){
 const email=env.CMS_ADMIN_EMAIL?.trim().toLowerCase();
 const key=env.CMS_AUTH_KEY,verifier=env.CMS_PASSWORD_VERIFIER;
 if(!kvAvailable()||!env.CMS_LOGIN_LIMITER||!email||!/^\S+@\S+\.\S+$/.test(email)||!key||!verifier||!secretPattern.test(key)||!secretPattern.test(verifier))return null;
 return {email,key,verifier};
}
export function cmsConfigured(){return Boolean(config());}
async function hmacKey(key:string){return crypto.subtle.importKey("raw",fromBase64(key),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
async function sessionKey(token:string,key:string){
 return "cms:session:"+base64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hmacKey(key),encoder.encode("cms-session:"+token))));
}
function cookieToken(raw:string|null){
 for(const value of (raw||"").split(";")){
  const [name,...rest]=value.trim().split("=");
  if(name===COOKIE){const token=rest.join("=");return secretPattern.test(token)?token:null;}
 }
 return null;
}
export async function cmsSession(raw:string|null):Promise<boolean>{
 const cfg=config(),token=cookieToken(raw);
 if(!cfg||!token)return false;
 try{return await env.CMS_KV!.get(await sessionKey(token,cfg.key))==="active";}
 catch{return false;}
}
export async function cmsLogin(email:string,password:string):Promise<string|null>{
 const cfg=config();
 if(!cfg)return null;
 const valid=await crypto.subtle.verify("HMAC",await hmacKey(cfg.key),fromBase64(cfg.verifier),encoder.encode("cms-password:"+password));
 if(!valid||email.trim().toLowerCase()!==cfg.email||!/^\d{10}$/.test(password))return null;
 const token=base64url(crypto.getRandomValues(new Uint8Array(32)));
 await env.CMS_KV!.put(await sessionKey(token,cfg.key),"active",{expirationTtl:SESSION_SECONDS});
 return token;
}
export async function cmsLogout(raw:string|null){
 const cfg=config(),token=cookieToken(raw);
 if(cfg&&token)await env.CMS_KV!.delete(await sessionKey(token,cfg.key));
}
export function sessionCookie(req:Request,token:string|null){
 const url=new URL(req.url),loopback=["localhost","127.0.0.1","[::1]"].includes(url.hostname);
 const secure=url.protocol==="https:"||!loopback;
 return COOKIE+"="+(token||"")+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+(token?SESSION_SECONDS:0)+(secure?"; Secure":"");
}
export function strictSameOrigin(req:Request){
 return req.headers.get("origin")===new URL(req.url).origin&&req.headers.get("sec-fetch-site")!=="cross-site";
}
