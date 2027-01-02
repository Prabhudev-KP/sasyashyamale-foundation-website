"use client";
import {useRef,useState,useEffect} from "react";
import {BookOpen,Image as Pic,LayoutDashboard,FolderLock,Mail,Plus,LogOut,Menu,X,LockKeyhole,RefreshCw} from "lucide-react";
import {categories} from "@/lib/foundation";
import type {KvData,KvEntry} from "@/lib/kv-cms";

type Tab="overview"|"gallery"|"blog"|"document"|"enquiries";
const tabs=[{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"gallery",label:"Gallery",icon:Pic},{id:"blog",label:"Blog posts",icon:BookOpen},{id:"document",label:"Private documents",icon:FolderLock},{id:"enquiries",label:"Enquiries",icon:Mail}] as const;
type Result={record?:KvEntry;entries?:KvEntry[];error?:string;ok?:boolean};

export default function KvAdmin({configured,authenticated,initial,loadError=false}:{configured:boolean;authenticated:boolean;initial:KvData;loadError?:boolean}){
 const [data,setData]=useState(initial);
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
 const change=(id:Tab)=>{setTab(id);setEdit(null);setCreating(false);setMessage("");setMenu(false);};
 if(!authenticated)return <main className="auth-page"><div className="auth-card">
  <a href="/"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
  <span className="icon-circle"><LockKeyhole size={27}/></span><h1>Administrator login</h1>
  {configured?<form onSubmit={login} style={{width:"100%",display:"grid",gap:"16px",textAlign:"left"}}>
   <label>Email address<input name="email" type="email" required autoComplete="username" maxLength={200} placeholder="Admin email"/></label>
   <label>Password<input name="password" type="password" required inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} autoComplete="current-password" placeholder="10-digit website password"/></label>
   <button className="button" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>
   {message&&<p className="form-message" role="alert">{message}</p>}
  </form>:<div className="form-message">The owner must finish the one-time Cloudflare KV and login setup before signing in.</div>}
  <a href="/" className="text-link">Return to website</a>
 </div></main>;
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
   <header className="admin-top"><button ref={menuToggle} aria-controls="admin-navigation" aria-expanded={menu} className="menu-toggle admin-mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Toggle admin menu">{menu?<X/>:<Menu/>}</button><div><h1>{tabs.find(t=>t.id===tab)?.label}</h1><p>Foundation administration</p></div><button className="button outline small" disabled={busy} onClick={refresh}><RefreshCw size={16}/> Refresh</button></header>
   {message&&<p className="form-message" role="status">{message}</p>}
   {tab==="overview"?<>
    <h2>Website content</h2><p>Manage and publish photos and articles directly from this dashboard.</p>
    <div className="admin-stats">{tabs.slice(1).map(t=><button key={t.id} className="admin-stat" disabled={busy} onClick={()=>change(t.id)}><t.icon size={24}/><span>{t.label}</span><strong>{t.id==="gallery"||t.id==="blog"?data.entries.filter(x=>x.kind===t.id).length:"–"}</strong><small>{t.id==="gallery"||t.id==="blog"?"Managed entries":"Future backend"}</small></button>)}</div>
    <section className="admin-panel"><h2>Quick actions</h2><div className="actions"><button className="button" disabled={busy} onClick={()=>{change("gallery");setCreating(true);}}>Upload activity photo</button><button className="button outline" disabled={busy} onClick={()=>{change("blog");setCreating(true);}}>Write blog post</button></div></section>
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
