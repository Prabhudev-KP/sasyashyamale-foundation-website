"use client";
import {useRef,useState,useEffect} from "react";
import {BookOpen,Image as Pic,LayoutDashboard,FolderLock,Mail,Plus,LogOut,Menu,X,LockKeyhole,RefreshCw,ShieldCheck,Users} from "lucide-react";
import {categories} from "@/lib/foundation";
import type {KvData,KvEntry} from "@/lib/kv-cms";
import type {CmsIdentity,CmsAccountView} from "@/lib/kv-auth";

type Tab="overview"|"gallery"|"blog"|"document"|"enquiries"|"account";
const NAV_TABS=[{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"gallery",label:"Gallery",icon:Pic},{id:"blog",label:"Blog posts",icon:BookOpen},{id:"document",label:"Private documents",icon:FolderLock},{id:"enquiries",label:"Enquiries",icon:Mail},{id:"account",label:"Account & security",icon:ShieldCheck}] as const;
type Result={record?:KvEntry;entries?:KvEntry[];error?:string;ok?:boolean;accounts?:CmsAccountView[];account?:CmsAccountView;temporaryPassword?:string};

export default function KvAdmin({configured,recoveryEnabled,user,initial,loadError=false}:{configured:boolean;recoveryEnabled:boolean;user:CmsIdentity|null;initial:KvData;loadError?:boolean}){
 const [data,setData]=useState(initial);
 const [recover,setRecover]=useState(false);
 const [recoveryEmail,setRecoveryEmail]=useState("");
 const [recoverySent,setRecoverySent]=useState(false);

 const tabs=NAV_TABS;
 const [accounts,setAccounts]=useState<CmsAccountView[]>([]);
 const [accountOp,setAccountOp]=useState<"create"|"reset"|"disable">("create");
 const [accountEmail,setAccountEmail]=useState("");
 const [temporary,setTemporary]=useState("");
 const [accountError,setAccountError]=useState("");

 const [tab,setTab]=useState<Tab>("overview");
 const [edit,setEdit]=useState<KvEntry|null>(null);const [creating,setCreating]=useState(false);
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState(loadError?"Unable to load content. Use Refresh to retry.":"");const [menu,setMenu]=useState(false);
 const menuToggle=useRef<HTMLButtonElement>(null);
 const closeMenu=()=>{setMenu(false);menuToggle.current?.focus();};
 useEffect(()=>{if(!menu)return;const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setMenu(false);menuToggle.current?.focus();}};document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[menu]);
 async function call(action:string,form?:FormData):Promise<Result>{
  const r=await fetch("/api/cms/"+action,{...(form?{method:"POST",body:form}:{method:"GET"}),cache:"no-store",credentials:"same-origin"});
  const result=await r.json() as Result;
  if(!r.ok){if(r.status===401&&action!=="login")window.location.reload();throw Error(result.error||"Unable to complete the request.");}
  return result;
 }
 async function login(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setMessage("");
  try{await call("login",f);window.location.reload();}
  catch(err){setMessage(err instanceof Error?err.message:"Sign in failed.");setBusy(false);}
 }
 async function recoverPassword(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);
  const action=recoverySent?"complete-recovery":"request-recovery";
  if(recoverySent&&f.get("newPassword")!==f.get("confirmPassword")){setMessage("New passwords do not match.");return;}
  f.delete("confirmPassword");setBusy(true);setMessage("");
  try{await call(action,f);
   if(recoverySent){setRecover(false);setRecoverySent(false);setMessage("Password reset. Sign in with your new password.");}
   else{setRecoverySent(true);setMessage("If the account is enabled, a recovery code will be sent to its email address. Check your inbox and spam folder.");}
  }catch(err){setMessage(err instanceof Error?err.message:"Unable to complete recovery.");}
  finally{setBusy(false);}
 }
 async function logout(){
  setBusy(true);try{await call("logout",new FormData());window.location.reload();}
  catch(err){setMessage(err instanceof Error?err.message:"Unable to sign out.");setBusy(false);}
 }
 async function refresh(){
  setBusy(true);setMessage("");
  try{const r=await call("data");setData({entries:r.entries||[]});setMessage("Content refreshed.");}
  catch(err){setMessage(err instanceof Error?err.message:"Unable to load records.");}
  finally{setBusy(false);}
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget);form.set("kind",tab);
  if(edit){form.set("id",edit.id);form.set("expectedUpdated",edit.updated);}
  setBusy(true);setMessage("");
  try{const r=await call("save",form);if(!r.record)throw Error("Save did not return a record.");const record=r.record;
   setData(old=>({entries:[record,...old.entries.filter(x=>x.id!==record.id)]}));
   setEdit(null);setCreating(false);setMessage(record.status==="published"?"Published directly to website storage. Some locations may take up to a minute or longer to update.":"Draft saved.");
  }catch(err){setMessage(err instanceof Error?err.message:"Unable to save content.");}
  finally{setBusy(false);}
 }
 async function remove(r:KvEntry){
  if(!confirm("Delete this "+(r.kind==="gallery"?"photo":"post")+"?"))return;
  const f=new FormData();f.set("id",r.id);f.set("expectedUpdated",r.updated);
  setBusy(true);setMessage("");
  try{await call("delete",f);setData(old=>({entries:old.entries.filter(x=>x.id!==r.id)}));if(edit?.id===r.id){setEdit(null);setCreating(false);}setMessage("Content deleted.");}
  catch(err){setMessage(err instanceof Error?err.message:"Unable to delete content.");}
  finally{setBusy(false);}
 }
 async function loadAccounts(){
  if(user?.role!=="owner")return;
  setBusy(true);setAccountError("");
  try{const r=await call("accounts");setAccounts(r.accounts||[]);}
  catch(e){setAccountError(e instanceof Error?e.message:"Unable to load accounts.");}
  finally{setBusy(false);}
 }
 async function passwordAction(e:React.FormEvent<HTMLFormElement>,action:"change-password"|"revoke-sessions"){
  e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setMessage("");
  if(action==="change-password"&&f.get("newPassword")!==f.get("confirmPassword")){setMessage("New passwords do not match.");setBusy(false);return;}
  f.delete("confirmPassword");
  try{await call(action,f);window.location.reload();}
  catch(err){setMessage(err instanceof Error?err.message:"Unable to update password.");setBusy(false);}
 }
 async function manageAccount(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget;const f=new FormData(form);
  if(accountOp==="disable"&&!confirm("Disable access for this administrator?"))return;
  setBusy(true);setAccountError("");setTemporary("");
  try{const r=await call("account-"+accountOp,f);
   if(r.account){const a=r.account;setAccounts(old=>[a,...old.filter(x=>x.email!==a.email)].sort((a,b)=>a.email.localeCompare(b.email)));}
   setTemporary(r.temporaryPassword||"");setAccountEmail("");form.reset();setMessage(accountOp==="disable"?"Account disabled.":"Account credentials updated.");
  }catch(e){setAccountError(e instanceof Error?e.message:"Unable to manage this account.");}
  finally{setBusy(false);}
 }
 function passwordForm(){return <form className="admin-editor" onSubmit={e=>passwordAction(e,"change-password")}>
   <h3>{user?.mustChange?"Set your own password":"Change password"}</h3>
   <label>Current password<input type="password" required name="currentPassword" autoComplete="current-password" maxLength={128}/></label>
   <label>New password<input type="password" required name="newPassword" autoComplete="new-password" minLength={16} maxLength={128}/></label>
   <label>Confirm new password<input type="password" required name="confirmPassword" autoComplete="new-password" minLength={16} maxLength={128}/></label>
   <p className="media-note">Use at least 16 characters, not only numbers. All existing sessions will be signed out as changes propagate.</p>
   <button className="button" disabled={busy}>{busy?"Saving…":"Change password"}</button>
 </form>;}
 const change=(id:Tab)=>{setTab(id);setEdit(null);setCreating(false);setTemporary("");setMessage("");setMenu(false);if(id==="account")void loadAccounts();};
 if(!user)return <main className="auth-page"><div className="auth-card">
  <a href="/"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
  <span className="icon-circle"><LockKeyhole size={27}/></span><h1>Administrator login</h1>
  {configured&&recover&&recoveryEnabled?<form onSubmit={recoverPassword} style={{width:"100%",display:"grid",gap:"16px",textAlign:"left"}}>
   <h2>Reset your password</h2>
   <label>Account email<input type="email" name="email" required maxLength={200} value={recoveryEmail} onChange={e=>{setRecoveryEmail(e.target.value);setRecoverySent(false);setMessage("");}}/></label>
   {recoverySent&&<><label>Recovery code from email<input name="code" required autoComplete="one-time-code" minLength={43} maxLength={43}/></label>
   <label>New password<input type="password" name="newPassword" required minLength={16} maxLength={128} autoComplete="new-password"/></label>
   <label>Confirm new password<input type="password" name="confirmPassword" required minLength={16} maxLength={128} autoComplete="new-password"/></label></>}
   <button className="button" disabled={busy}>{busy?"Please wait…":recoverySent?"Reset password":"Email recovery code"}</button>
   {message&&<p className="form-message" role="status">{message}</p>}
   <button type="button" className="button outline" disabled={busy} onClick={()=>{setRecover(false);setRecoverySent(false);setMessage("");}}>Back to sign in</button>
  </form>:configured?<form onSubmit={login} style={{width:"100%",display:"grid",gap:"16px",textAlign:"left"}}>
   <label>Email address<input name="email" type="email" required autoComplete="username" maxLength={200} placeholder="Admin email"/></label>
   <label>Password<input name="password" type="password" required maxLength={128} autoComplete="current-password" placeholder="Website password"/></label>
   <button className="button" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>
   {message&&<p className="form-message" role="alert">{message}</p>}
   {recoveryEnabled?<button type="button" className="button outline" disabled={busy} onClick={()=>{setRecover(true);setMessage("");}}>Forgot password?</button>:<p className="media-note">Forgot your password? Contact the website owner.</p>}
  </form>:<div className="form-message">The owner must finish the one-time Cloudflare KV and login setup before signing in.</div>}
  <a href="/" className="text-link">Return to website</a>
 </div></main>;
 if(user.mustChange)return <main className="auth-page"><section className="auth-card" style={{width:"100%",maxWidth:520}}>
   <a href="/"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
   <span className="icon-circle"><LockKeyhole size={27}/></span><h1>Change your temporary password</h1>
   <p>Signed in as {user.email}. Set a personal password before accessing the dashboard.</p>
   {message&&<p role="alert" className="form-message">{message}</p>}
   {passwordForm()}<button onClick={logout} disabled={busy} className="button outline">Sign out</button>
 </section></main>;
 const records=data.entries.filter(e=>e.kind===tab);
 const label=tab==="gallery"?"photo":"post";
 return <div className="admin-shell">
  <aside id="admin-navigation" className={menu?"admin-side open":"admin-side"}>
   <button className="admin-close-menu" type="button" onClick={closeMenu} aria-label="Close admin menu"><X size={22}/></button>
   <a href="/" className="admin-brand"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
   <div className="admin-side-label">Content management</div>
   {tabs.map(t=><button key={t.id} disabled={busy} onClick={()=>change(t.id)} className={tab===t.id?"admin-nav active":"admin-nav"}><t.icon size={19}/>{t.label}</button>)}
   <div className="admin-bottom"><a href="/" className="admin-nav">View website</a><button className="admin-nav" disabled={busy} onClick={logout}><LogOut size={18}/> Sign out</button></div>
  </aside>
  <main className="admin-main">
   <header className="admin-top"><button ref={menuToggle} aria-controls="admin-navigation" aria-expanded={menu} className="menu-toggle admin-mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Toggle admin menu">{menu?<X/>:<Menu/>}</button><div><h1>{tabs.find(t=>t.id===tab)?.label}</h1><p>{user.role==="owner"?"Super Admin":"Content Administrator"} · {user.email}</p></div><button className="button outline small" disabled={busy} onClick={tab==="account"?loadAccounts:refresh}><RefreshCw size={16}/> Refresh</button></header>
   {message&&<p className="form-message" role="status">{message}</p>}
   {tab==="overview"?<>
    <h2>Website content</h2><p>Manage and publish photos and articles directly from this dashboard.</p>
    <div className="admin-stats">{tabs.slice(1).filter(t=>t.id!=="account").map(t=><button key={t.id} className="admin-stat" disabled={busy} onClick={()=>change(t.id)}><t.icon size={24}/><span>{t.label}</span><strong>{t.id==="gallery"||t.id==="blog"?data.entries.filter(x=>x.kind===t.id).length:"–"}</strong><small>{t.id==="gallery"||t.id==="blog"?"Managed entries":"Future backend"}</small></button>)}</div>
    <section className="admin-panel"><h2>Quick actions</h2><div className="actions"><button className="button" disabled={busy} onClick={()=>{change("gallery");setCreating(true);}}>Upload activity photo</button><button className="button outline" disabled={busy} onClick={()=>{change("blog");setCreating(true);}}>Write blog post</button></div></section>
   </>:tab==="account"?<>
    <section className="admin-panel"><h2>Account &amp; security</h2><p>{user.email} · {user.role==="owner"?"Super Admin":"Content Administrator"}</p>
     {passwordForm()}
     <form className="admin-editor" onSubmit={e=>passwordAction(e,"revoke-sessions")}>
      <h3>Sign out all sessions</h3><label>Confirm current password<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={128}/></label>
      <button className="button outline" disabled={busy}>Sign out all sessions</button>
     </form>
     {user.role==="editor"&&<p>Forgot your password? {recoveryEnabled?"Use Forgot password on the sign-in page, or contact the website owner.":"Contact the website owner for a temporary password."}</p>}
    </section>
    {user.role==="owner"&&<section className="admin-panel">
     <div className="section-heading"><div><h2><Users size={22}/> Content administrators</h2><p>Create, reset or disable separate accounts. Your owner account cannot be modified here.</p></div></div>
     {accountError&&<p className="form-message" role="alert">{accountError}</p>}
     {accounts.length?<div className="record-list">{accounts.map(a=><article className="record" key={a.email}>
       <div className="record-main"><h3>{a.email}</h3><span className="record-status">{a.disabled?"Disabled":a.mustChange?(a.temporaryExpires&&a.temporaryExpires<Date.now()?"Temporary password expired":"Password change required"):"Active"}</span></div>
       <div className="record-actions"><button className="button outline small" disabled={busy} onClick={()=>{setAccountOp("reset");setAccountEmail(a.email);setTemporary("");}}>Reset</button><button className="button outline small" disabled={busy||a.disabled} onClick={()=>{setAccountOp("disable");setAccountEmail(a.email);setTemporary("");}}>Disable</button></div>
     </article>)}</div>:<p>No additional administrator accounts.</p>}
     <form className="admin-editor" onSubmit={manageAccount}>
       <h3>Manage administrator</h3>
       <label>Action<select value={accountOp} onChange={e=>{setAccountOp(e.target.value as typeof accountOp);setTemporary("");}}><option value="create">Create account</option><option value="reset">Reset password / restore access</option><option value="disable">Disable account</option></select></label>
       <label>Administrator email<input type="email" name="email" maxLength={200} required value={accountEmail} onChange={e=>setAccountEmail(e.target.value)}/></label>
       <label>Your current owner password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128}/></label>
       <button className="button" disabled={busy}>{busy?"Saving…":accountOp==="create"?"Create administrator":accountOp==="reset"?"Generate temporary password":"Disable administrator"}</button>
     </form>
     {temporary&&<div className="admin-editor" role="status"><h3>Temporary password — copy now</h3><p>Share privately with the administrator. It expires in 24 hours and must be changed on their first login.</p><input readOnly value={temporary} aria-label="Generated temporary password" onFocus={e=>e.target.select()}/><button className="button outline" onClick={()=>setTemporary("")}>Hide password</button></div>}
    </section>}
   </>:tab==="document"||tab==="enquiries"?<section className="admin-panel"><div className="empty-state">{tab==="document"?<FolderLock size={36}/>:<Mail size={36}/>}<h2>{tab==="document"?"Private documents":"Enquiry inbox"}</h2><p>Available after the later D1 and R2 setup. Do not upload confidential documents or collect private enquiries during testing.</p></div></section>:<section className="admin-panel">
    <div className="section-heading"><div><h2>{tab==="gallery"?"Activity photographs":"Blog and updates"}</h2><p>Save drafts or publish directly. No repository access is required.</p></div><button className="button small" disabled={busy} onClick={()=>{setCreating(true);setEdit(null);setMessage("");}}><Plus size={18}/> Add {label}</button></div>
    {(creating||edit)&&<form className="admin-editor" key={edit?.id||"new-"+tab} onSubmit={submit}>
     <h3>{edit?"Edit":"New"} {label}</h3>
     <label>Title<input required name="title" maxLength={160} defaultValue={edit?.title||""}/></label>
     <label>Category<select name="category" defaultValue={edit?.category||categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}{tab==="blog"&&<option>Foundation update</option>}</select></label>
     <label>{tab==="gallery"?"Caption":"Article summary"}<textarea name="summary" rows={3} maxLength={500} required={tab==="blog"} defaultValue={edit?.summary||""}/></label>
     {tab==="blog"&&<label>Article body<textarea name="body" rows={10} required maxLength={40000} defaultValue={edit?.body||""}/></label>}
     <label>Photo (JPEG, PNG, WebP · max 8 MB)<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required={tab==="gallery"&&!edit}/></label>
     <label>Image description (alt text)<input name="alt" maxLength={220} required={tab==="gallery"} defaultValue={edit?.alt||""}/></label>
     {edit?.asset&&<p className="media-note">Current image: {edit.filename}. Leave blank to retain it.</p>}
     <label>Visibility<select name="status" defaultValue={edit?.status||"draft"}><option value="draft">Draft – admin only</option><option value="published">Published – visible on website</option></select></label>
     <div className="actions"><button disabled={busy} className="button">{busy?"Saving…":"Save "+label}</button><button type="button" className="button outline" disabled={busy} onClick={()=>{setCreating(false);setEdit(null);}}>Cancel</button></div>
    </form>}
    {records.length?<div className="record-list">{records.map(r=><article className="record" key={r.id}>{r.asset?<img src={"/api/media/"+r.id+"?v="+encodeURIComponent(r.updated)} alt={r.alt||r.title}/>:<div className="record-icon"><BookOpen/></div>}<div className="record-main"><h3>{r.title}</h3><p>{r.category}</p><p className="media-note">{r.summary}</p><span className="record-status">{r.status}</span></div><div className="record-actions"><button className="button outline small" disabled={busy} onClick={()=>{setEdit(r);setCreating(false);setMessage("");window.scrollTo({top:0,behavior:"smooth"});}}>Edit</button><button className="button outline small" disabled={busy} onClick={()=>void remove(r)}>Delete</button></div></article>)}</div>:<div className="empty-state"><h3>No {tab==="gallery"?"new photos":"posts"} yet.</h3><p>{tab==="gallery"?"The existing website photographs remain in the gallery. Add new photos here.":"Create your first new foundation update."}</p></div>}
   </section>}
  </main>
 </div>;
}
