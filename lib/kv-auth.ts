import {env} from "cloudflare:workers";
import {CmsError} from "@/lib/kv-cms";

const COOKIE="sasya_cms_session",SESSION_SECONDS=4*60*60;
const secretPattern=/^[A-Za-z0-9_-]{43}$/;
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder=new TextEncoder();
const ACCOUNT_PREFIX="cms:account:";
const OWNER_KEY="cms:owner";
export type CmsRole="owner"|"editor";
export type CmsIdentity={email:string;role:CmsRole;mustChange:boolean};
export type CmsAccountView={email:string;disabled:boolean;mustChange:boolean;updated:string;temporaryExpires:number|null};
type Config={email:string;key:string;verifier:string};
type Account={email:string;role:CmsRole;verifier:string;salt:string;revision:string;disabled:boolean;mustChange:boolean;temporaryExpires:number|null;updated:string;epoch?:string;legacy?:boolean};
type Session={email:string;revision:string;role:CmsRole};
function base64url(raw:Uint8Array){return btoa(String.fromCharCode(...raw)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
function fromBase64(value:string){return Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")+"="),c=>c.charCodeAt(0));}
function randomToken(){return base64url(crypto.getRandomValues(new Uint8Array(32)));}
// Only configuration names and error codes, never binding values, credentials or IDs.
export function cmsConfigIssues():string[]{
 const issues:string[]=[];
 if(env.FOUNDATION_KV_CMS!=="1")issues.push("FOUNDATION_KV_CMS missing or not string 1");
 if(!env.CMS_KV)issues.push("CMS_KV binding missing");
 if(env.DB||env.BUCKET)issues.push("Unexpected legacy DB/BUCKET binding in KV mode");
 if(!env.CMS_LOGIN_LIMITER)issues.push("CMS_LOGIN_LIMITER binding missing");
 const email=env.CMS_ADMIN_EMAIL,key=env.CMS_AUTH_KEY,verifier=env.CMS_PASSWORD_VERIFIER;
 if(typeof email!=="string"||!emailPattern.test(email.trim()))issues.push("CMS_ADMIN_EMAIL missing or invalid");
 if(typeof key!=="string"||!secretPattern.test(key))issues.push("CMS_AUTH_KEY missing or invalid format (expected 43 base64url characters)");
 if(typeof verifier!=="string"||!secretPattern.test(verifier))issues.push("CMS_PASSWORD_VERIFIER missing or invalid format (expected 43 base64url characters)");
 return issues;
}
function config():Config|null{
 if(cmsConfigIssues().length)return null;
 return {email:env.CMS_ADMIN_EMAIL!.trim().toLowerCase(),key:env.CMS_AUTH_KEY!,verifier:env.CMS_PASSWORD_VERIFIER!};
}
export function cmsConfigured(){return Boolean(config());}
let lastConfigWarning=0;
export function reportCmsConfigIssues(){
 const issues=cmsConfigIssues();
 if(issues.length&&Date.now()-lastConfigWarning>=30000){
  lastConfigWarning=Date.now();
  console.warn("[cms-config] Admin login disabled:",issues.join("; "));
 }
}
function requiredConfig(){const c=config();if(!c)throw new CmsError(503,"Administrator access has not been configured.");return c;}
function ns(){return env.CMS_KV!;}
async function hmacKey(key:string){return crypto.subtle.importKey("raw",fromBase64(key),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
async function sign(key:string,value:string){return base64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hmacKey(key),encoder.encode(value))));}
async function sessionKey(token:string,key:string){return "cms:session:"+await sign(key,"cms-session:"+token);}
async function accountKey(email:string){return ACCOUNT_PREFIX+base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(email))));}
function normalizeEmail(email:string){return email.trim().toLowerCase();}
function validEmail(email:string){return email.length<=200&&emailPattern.test(email);}
function view(a:Account):CmsAccountView{return {email:a.email,disabled:a.disabled,mustChange:a.mustChange,updated:a.updated,temporaryExpires:a.temporaryExpires};}
function identity(a:Account):CmsIdentity{return {email:a.email,role:a.role,mustChange:a.mustChange};}
function active(a:Account|null):a is Account{return !!a&&!a.disabled&&(!a.mustChange||!!a.temporaryExpires&&a.temporaryExpires>Date.now());}
function validateStored(a:Account|null,email:string,role:CmsRole):Account|null{
 if(!a)return null;
 if(a.email!==email||a.role!==role||!secretPattern.test(a.verifier)||typeof a.revision!=="string"||typeof a.salt!=="string"||typeof a.disabled!=="boolean"||typeof a.mustChange!=="boolean")throw new CmsError(503,"Account storage is unavailable.");
 return a;
}
async function owner(cfg:Config):Promise<Account>{
 const epoch=await sign(cfg.key,"cms-owner-epoch:"+cfg.email+":"+cfg.verifier);
 const raw=await ns().get<Account>(OWNER_KEY,"json");
 // Rotating the original Cloudflare secrets intentionally restores bootstrap access.
 if(raw?.epoch===epoch){const a=validateStored(raw,cfg.email,"owner");if(a&&!a.disabled&&!a.mustChange)return a;throw new CmsError(503,"Owner account unavailable.");}
 return {email:cfg.email,role:"owner",verifier:cfg.verifier,salt:"",revision:epoch,epoch,legacy:true,disabled:false,mustChange:false,temporaryExpires:null,updated:""};
}
async function account(cfg:Config,email:string):Promise<Account|null>{
 if(email===cfg.email)return owner(cfg);
 if(!validEmail(email))return null;
 return validateStored(await ns().get<Account>(await accountKey(email),"json"),email,"editor");
}
async function verifyPassword(cfg:Config,a:Account,password:string){
 if(password.length>128||password.length===0)return false;
 const value=a.legacy?"cms-password:"+password:JSON.stringify(["cms-account-password",a.email,a.salt,password]);
 return crypto.subtle.verify("HMAC",await hmacKey(cfg.key),fromBase64(a.verifier),encoder.encode(value));
}
async function withPassword(cfg:Config,a:Account,password:string,temporary=false):Promise<Account>{
 const salt=randomToken();
 return {...a,legacy:false,salt,verifier:await sign(cfg.key,JSON.stringify(["cms-account-password",a.email,salt,password])),revision:crypto.randomUUID(),disabled:false,mustChange:temporary,temporaryExpires:temporary?Date.now()+86400000:null,updated:new Date().toISOString()};
}
async function writeAccount(a:Account){await ns().put(a.role==="owner"?OWNER_KEY:await accountKey(a.email),JSON.stringify(a));}
function cookieToken(raw:string|null){
 for(const value of (raw||"").split(";")){
  const [name,...rest]=value.trim().split("=");
  if(name===COOKIE){const token=rest.join("=");return secretPattern.test(token)?token:null;}
 }
 return null;
}
async function sessionAccount(raw:string|null):Promise<Account|null>{
 const cfg=config(),token=cookieToken(raw);
 if(!cfg||!token)return null;
 try{
  const session=await ns().get<Session>(await sessionKey(token,cfg.key),"json");
  if(!session||typeof session.email!=="string"||!["owner","editor"].includes(session.role))return null;
  const a=await account(cfg,session.email);
  return active(a)&&a.role===session.role&&a.revision===session.revision?a:null;
 }catch{return null;}
}
export async function cmsIdentity(raw:string|null):Promise<CmsIdentity|null>{const a=await sessionAccount(raw);return a?identity(a):null;}
export async function cmsSession(raw:string|null):Promise<boolean>{const a=await sessionAccount(raw);return Boolean(a&&!a.mustChange);}
export async function cmsLogin(email:string,password:string):Promise<string|null>{
 const cfg=config();
 if(!cfg)return null;
 const a=await account(cfg,normalizeEmail(email));
 if(!active(a)||!await verifyPassword(cfg,a,password))return null;
 const token=randomToken();
 await ns().put(await sessionKey(token,cfg.key),JSON.stringify({email:a.email,revision:a.revision,role:a.role} satisfies Session),{expirationTtl:SESSION_SECONDS});
 return token;
}
export async function cmsLogout(raw:string|null){
 const cfg=config(),token=cookieToken(raw);
 if(cfg&&token)await ns().delete(await sessionKey(token,cfg.key));
}
async function authenticated(raw:string|null){const a=await sessionAccount(raw);if(!a)throw new CmsError(401,"Sign in required.");return a;}
async function confirmPassword(cfg:Config,a:Account,password:string){
 if(!(await env.CMS_LOGIN_LIMITER!.limit({key:"cms-confirm:"+await accountKey(a.email)})).success)throw new CmsError(429,"Too many password attempts. Try again in a minute.");
 if(!await verifyPassword(cfg,a,password))throw new CmsError(400,"Current password is incorrect.");
}
export async function changeCmsPassword(raw:string|null,current:string,next:string){
 const cfg=requiredConfig(),a=await authenticated(raw);
 if(next.length<16||next.length>128||!next.trim()||next===current||/^\d+$/.test(next))throw new CmsError(400,"Choose a different password of 16–128 characters, not only numbers.");
 await confirmPassword(cfg,a,current);
 await writeAccount(await withPassword(cfg,a,next));
 await cmsLogout(raw);
}
export async function revokeCmsSessions(raw:string|null,current:string){
 const cfg=requiredConfig(),a=await authenticated(raw);
 if(a.mustChange)throw new CmsError(403,"Change your temporary password first.");
 await confirmPassword(cfg,a,current);
 await writeAccount({...a,revision:crypto.randomUUID(),updated:new Date().toISOString()});
 await cmsLogout(raw);
}
async function onlyOwner(raw:string|null){const a=await authenticated(raw);if(a.role!=="owner"||a.mustChange)throw new CmsError(403,"Owner access required.");return a;}
export async function listCmsAccounts(raw:string|null):Promise<CmsAccountView[]>{
 await onlyOwner(raw);
 const found=await ns().list({prefix:ACCOUNT_PREFIX,limit:100});
 if(!found.keys.length)return [];
 const records=await ns().get<Account>(found.keys.map(k=>k.name),"json");
 return [...records.values()].filter((a):a is Account=>Boolean(a&&a.role==="editor")).map(view).sort((a,b)=>a.email.localeCompare(b.email));
}
export async function manageCmsAccount(raw:string|null,operation:"create"|"reset"|"disable",emailInput:string,currentPassword:string){
 const cfg=requiredConfig(),a=await onlyOwner(raw);
 const email=normalizeEmail(emailInput);
 if(!validEmail(email)||email===cfg.email)throw new CmsError(400,"Enter a different valid administrator email.");
 await confirmPassword(cfg,a,currentPassword);
 const existing=await account(cfg,email);
 if(operation==="create"&&existing)throw new CmsError(409,"This account already exists. Reset it to restore access.");
 if(operation!=="create"&&!existing)throw new CmsError(404,"Account not found.");
 if(operation==="disable"&&existing){
  const disabled={...existing,disabled:true,revision:crypto.randomUUID(),updated:new Date().toISOString()};
  await writeAccount(disabled);return {account:view(disabled)};
 }
 if(operation==="create"){
  const records=await ns().list({prefix:ACCOUNT_PREFIX,limit:100});
  if(records.keys.length>=100||!records.list_complete)throw new CmsError(409,"The testing account limit has been reached.");
 }
 // Temporary password has 144 bits of randomness, is disclosed once, and expires in 24 hours.
 const temporaryPassword=base64url(crypto.getRandomValues(new Uint8Array(18)));
 const next=await withPassword(cfg,existing||{email,role:"editor",verifier:"",salt:"",revision:"",disabled:false,mustChange:true,temporaryExpires:null,updated:""},temporaryPassword,true);
 await writeAccount(next);
 return {account:view(next),temporaryPassword};
}
// Email recovery is optional and sends only to an existing, enabled account.
// A high-entropy recovery code is stored as a keyed verifier, never plaintext.
type Recovery={email:string;revision:string;verifier:string;issued:number;expires:number};
export function recoveryConfigured(){return Boolean(env.CMS_EMAIL_API_KEY?.trim()&&env.CMS_EMAIL_FROM?.trim());}
async function recoveryKey(email:string){return "cms:recovery:"+await accountKey(email);}
async function recoveryLimit(action:string,email:string){
 const limiter=env.CMS_LOGIN_LIMITER!;
 if(!(await limiter.limit({key:"cms-recover-global:"+action})).success||!(await limiter.limit({key:"cms-recover:"+action+":"+await accountKey(email)})).success)throw new CmsError(429,"Too many recovery attempts. Try again in a minute.");
}
export async function requestCmsRecovery(emailInput:string){
 const cfg=requiredConfig(),email=normalizeEmail(emailInput);
 if(!recoveryConfigured())throw new CmsError(503,"Email recovery is not configured. Contact the website owner.");
 if(!validEmail(email))throw new CmsError(400,"Enter a valid email address.");
 await recoveryLimit("send",email);
 const a=await account(cfg,email);
 if(!a||a.disabled)return;
 const k=await recoveryKey(email),previous=await ns().get<Recovery>(k,"json");
 if(previous&&Date.now()-previous.issued<60000)return;
 const code=randomToken(),issued=Date.now();
 const recovery:Recovery={email,revision:a.revision,verifier:await sign(cfg.key,JSON.stringify(["cms-recovery",email,code])),issued,expires:issued+15*60*1000};
 await ns().put(k,JSON.stringify(recovery),{expirationTtl:900});
 try{
  const result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.CMS_EMAIL_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.CMS_EMAIL_FROM,to:[a.email],subject:"Sasya Shyamale website password recovery",text:"Your password recovery code is:\n\n"+code+"\n\nThis code expires in 15 minutes. Return to the website administrator login, choose Forgot password, and enter the code with your new password. If you did not request this, ignore this email. Never share this code."})});
  if(!result.ok){try{await ns().delete(k);}catch{}}
 }catch{try{await ns().delete(k);}catch{}}
 // Identical result regardless of account existence or delivery failure.
}
export async function completeCmsRecovery(emailInput:string,code:string,password:string){
 const cfg=requiredConfig(),email=normalizeEmail(emailInput);
 if(!recoveryConfigured())throw new CmsError(503,"Email recovery is not configured. Contact the website owner.");
 if(password.length<16||password.length>128||!password.trim()||/^\d+$/.test(password))throw new CmsError(400,"Choose a password of 16–128 characters, not only numbers.");
 if(!validEmail(email)||!secretPattern.test(code))throw new CmsError(400,"Invalid or expired recovery code.");
 await recoveryLimit("complete",email);
 const a=await account(cfg,email),k=await recoveryKey(email),pending=await ns().get<Recovery>(k,"json");
 if(!a||a.disabled||!pending||pending.email!==email||pending.revision!==a.revision||pending.expires<=Date.now()||!secretPattern.test(pending.verifier)||!await crypto.subtle.verify("HMAC",await hmacKey(cfg.key),fromBase64(pending.verifier),encoder.encode(JSON.stringify(["cms-recovery",email,code]))))throw new CmsError(400,"Invalid or expired recovery code.");
 await writeAccount(await withPassword(cfg,a,password));
 try{await ns().delete(k);}catch{/* Revision rotation invalidates the previous code. */}
}
export function sessionCookie(req:Request,token:string|null){
 const url=new URL(req.url),loopback=["localhost","127.0.0.1","[::1]"].includes(url.hostname);
 const secure=url.protocol==="https:"||!loopback;
 return COOKIE+"="+(token||"")+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+(token?SESSION_SECONDS:0)+(secure?"; Secure":"");
}
export function strictSameOrigin(req:Request){return req.headers.get("origin")===new URL(req.url).origin&&req.headers.get("sec-fetch-site")!=="cross-site";}
