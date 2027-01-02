"use client";
import "./github-admin.css";
import {useRef,useState} from "react";
import {BookOpen,Image as Pic,LayoutDashboard,FolderLock,Mail,GitBranch,Plus,LogOut,Menu,X,ExternalLink} from "lucide-react";
import {CMS_REPO,CMS_BRANCH,CmsData,CmsEntry,CmsImage,CmsSnapshot,GithubCms,inspectImage,parseCms} from "@/lib/github-cms";
import {categories} from "@/lib/foundation";

type Tab="overview"|"gallery"|"blog"|"document"|"enquiries";
const tabs=[{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"gallery",label:"Gallery",icon:Pic},{id:"blog",label:"Blog posts",icon:BookOpen},{id:"document",label:"Private documents",icon:FolderLock},{id:"enquiries",label:"Enquiries",icon:Mail}] as const;
export default function GithubAdmin({initial}:{initial:CmsData}){
 const [data,setData]=useState(initial);const [tab,setTab]=useState<Tab>("overview");
 const [snapshot,setSnapshot]=useState<CmsSnapshot|null>(null);
 const token=useRef("");const tokenInput=useRef<HTMLInputElement>(null);
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const [edit,setEdit]=useState<CmsEntry|null>(null);const [creating,setCreating]=useState(false);const [menu,setMenu]=useState(false);
 const [images,setImages]=useState<Record<string,string>>({});
 const [lastCommit,setLastCommit]=useState("");
 const change=(id:Tab)=>{setTab(id);setEdit(null);setCreating(false);setMenu(false);setMessage("");};
 const reset=()=>{token.current="";if(tokenInput.current)tokenInput.current.value="";setSnapshot(null);setData(initial);setImages({});setLastCommit("");setEdit(null);setCreating(false);setMessage("Disconnected. You're back in the local test workspace.");};
 async function connect(e:React.FormEvent){
  e.preventDefault();const value=tokenInput.current?.value.trim()||token.current;
  if(!value){setMessage("Enter a fine-grained GitHub token to connect.");return;}
  setBusy(true);setMessage("");
  if(tokenInput.current)tokenInput.current.value="";
  try{const fresh=await new GithubCms(value).load();token.current=value;setData(fresh.data);setSnapshot(fresh);setEdit(null);setCreating(false);setImages({});setLastCommit("");setMessage("Repository loaded. Saving changes will commit public content to main.");}
  catch(error){token.current="";setSnapshot(null);setData(initial);setImages({});setMessage(error instanceof Error?error.message:"Unable to connect.");}
  finally{setBusy(false);}
 }
 async function save(next:CmsData,image?:CmsImage,removedAsset?:string){
  setMessage("");setBusy(true);
  try{
   const checked=parseCms(next);
   if(snapshot){
    if(!token.current)throw Error("Reconnect to GitHub before saving.");
    if(!confirm("Commit this public content change to GitHub main? The linked Cloudflare website may rebuild."))return false;
    const updated=await new GithubCms(token.current).save(snapshot,checked,image,removedAsset);
    setSnapshot(updated);setData(updated.data);setLastCommit(updated.head);
    setMessage("Saved to GitHub. The linked Cloudflare build will publish the change after successful deployment.");
   } else {
    setData(checked);
    if(image)setImages(old=>({...old,[image.path]:image.preview}));
    setMessage("Saved in this browser test session only. Connect GitHub for permanent changes.");
   }
   if(removedAsset)setImages(old=>{const next={...old};delete next[removedAsset];return next;});
   return true;
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to save the change.");return false;}
  finally{setBusy(false);}
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const fields=new FormData(e.currentTarget);
  const value=(k:string)=>String(fields.get(k)||"").trim();
  const id=edit?.id||"cms-"+crypto.randomUUID();
  const now=new Date().toISOString();
  let image:CmsImage|undefined;
  try{
   const file=fields.get("file");
   if(file instanceof File&&file.size)image=await inspectImage(file,id);
   const entry:CmsEntry={id,kind:tab==="gallery"?"gallery":"blog",title:value("title"),category:value("category") as CmsEntry["category"],summary:value("summary"),body:tab==="blog"?value("body"):"",alt:value("alt"),asset:image?.path||edit?.asset||"",mime:image?.mime||edit?.mime||"",filename:image?.filename||edit?.filename||"",size:image?.size||edit?.size||0,status:"published",created:edit?.created||now,updated:now};
   const next={version:1 as const,entries:[entry,...data.entries.filter(x=>x.id!==id)]};
   if(await save(next,image,image?edit?.asset:undefined)){setEdit(null);setCreating(false);}
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to read the image.");}
 }
 const photoSrc=(entry:CmsEntry)=>images[entry.asset]||(snapshot?"https://raw.githubusercontent.com/"+CMS_REPO+"/"+snapshot.head+"/public"+entry.asset:entry.asset);
 const records=data.entries.filter(x=>x.kind===tab);
 const label=tab==="gallery"?"photo":"post";
 return <div className="admin-shell">
  <aside className={menu?"admin-side open":"admin-side"} id="cms-navigation">
   <button type="button" className="admin-close-menu" onClick={()=>setMenu(false)} aria-label="Close admin menu"><X/></button>
   <a href="/" className="admin-brand"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
   <div className="admin-side-label">Content management</div>
   {tabs.map(t=><button disabled={busy} key={t.id} className={tab===t.id?"admin-nav active":"admin-nav"} onClick={()=>change(t.id)}><t.icon size={19}/>{t.label}</button>)}
   <div className="admin-bottom"><a href="/" className="admin-nav">View website</a><a href="/admin/database" className="admin-nav"><FolderLock size={18}/> Database admin</a>{snapshot&&<button className="admin-nav" disabled={busy} onClick={reset}><LogOut size={18}/> Disconnect GitHub</button>}</div>
  </aside>
  <main className="admin-main">
   <header className="admin-top"><button type="button" className="menu-toggle admin-mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Toggle admin menu" aria-controls="cms-navigation" aria-expanded={menu}>{menu?<X/>:<Menu/>}</button><div><h1>{tabs.find(t=>t.id===tab)?.label}</h1><p>GitHub content management</p></div><div className="private-label"><GitBranch size={18}/>{snapshot?"GitHub connected":"Local test mode"}</div></header>
   <section className="admin-panel" style={{marginTop:0}}>
    <h2>Repository connection</h2>
    <p>{snapshot?"Changes will be committed to the public repository.":"Try the panel without signing in. Local test changes disappear when you reload; connect GitHub to publish permanently."}</p>
    <p className="media-note">Public photos and articles only. Never enter private records, personal enquiries or confidential drafts.</p>
    {snapshot?<div className="actions"><button className="button outline small" disabled={busy} onClick={reset}>Disconnect</button><a className="button outline small" href={"https://github.com/"+CMS_REPO+"/tree/"+CMS_BRANCH} target="_blank" rel="noreferrer">View repository <ExternalLink size={15}/></a></div>:<form className="cms-connect" onSubmit={connect}><label>GitHub fine-grained token<input ref={tokenInput} type="password" required autoComplete="off" placeholder="Paste your repository token here"/></label><button className="button" disabled={busy}>{busy?"Connecting…":"Connect GitHub"}</button><a className="text-link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a token</a></form>}
    {!snapshot&&<p className="media-note">Select only this repository, Contents: read and write. Token stays in memory and is sent only to GitHub. No D1 or R2 setup required.</p>}
    {snapshot&&<form onSubmit={connect}><button className="button outline small" disabled={busy}>Reload latest content</button></form>}
   </section>
   {message&&<p className="form-message" role="status">{message}{lastCommit&&<><br/><a className="text-link" href={"https://github.com/"+CMS_REPO+"/commit/"+lastCommit} target="_blank" rel="noreferrer">View saved commit</a></>}</p>}
   {tab==="overview"?<>
    <section className="admin-panel"><h2>Foundation administration</h2><div className="admin-stats">{tabs.slice(1).map(t=><button key={t.id} className="admin-stat" disabled={busy} onClick={()=>change(t.id)}><t.icon size={24}/><span>{t.label}</span><strong>{t.id==="gallery"||t.id==="blog"?data.entries.filter(x=>x.kind===t.id).length:"–"}</strong><small>{t.id==="gallery"||t.id==="blog"?"CMS entries":"Available after database setup"}</small></button>)}</div><div className="actions" style={{marginTop:20}}><button className="button" disabled={busy} onClick={()=>{change("gallery");setCreating(true)}}>Upload activity photo</button><button className="button outline" disabled={busy} onClick={()=>{change("blog");setCreating(true)}}>Write blog post</button></div></section>
   </>:tab==="document"||tab==="enquiries"?<section className="admin-panel"><div className="empty-state">{tab==="document"?<FolderLock size={36}/>:<Mail size={36}/>}<h2>{tab==="document"?"Private documents":"Enquiry inbox"}</h2><p>Reserved for the later D1 and R2 setup. These records must not be committed to the public GitHub repository.</p></div></section>:<section className="admin-panel">
    <div className="section-heading"><div><h2>{tab==="gallery"?"Activity photographs":"Blog and updates"}</h2><p>{snapshot?"Save and publish through GitHub.":"Create and edit sample content in this test session."}</p></div><button className="button small" disabled={busy} onClick={()=>{setCreating(true);setEdit(null);setMessage("")}}><Plus size={18}/> Add {label}</button></div>
    {(creating||edit)&&<form className="admin-editor" key={edit?.id||"new-"+tab} onSubmit={submit}>
     <h3>{edit?"Edit":"New"} {label}</h3>
     <label>Title<input required name="title" maxLength={160} defaultValue={edit?.title||""}/></label>
     <label>Category<select name="category" defaultValue={edit?.category||categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}{tab==="blog"&&<option>Foundation update</option>}</select></label>
     <label>{tab==="gallery"?"Caption":"Article summary"}<textarea name="summary" rows={3} maxLength={500} required={tab==="blog"} defaultValue={edit?.summary||""}/></label>
     {tab==="blog"&&<label>Article body<textarea name="body" rows={10} required maxLength={40000} defaultValue={edit?.body||""}/></label>}
     <label>Image (JPEG, PNG, WebP · max 8 MB)<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required={tab==="gallery"&&!edit}/></label>
     <label>Image description<input name="alt" maxLength={220} required={tab==="gallery"} defaultValue={edit?.alt||""}/></label>
     {edit?.asset&&<p className="media-note">Current image: {edit.filename}. Leave blank to retain it.</p>}
     <div className="actions"><button disabled={busy} className="button">{busy?"Saving…":snapshot?"Save to GitHub":"Save test "+label}</button><button type="button" className="button outline" disabled={busy} onClick={()=>{setCreating(false);setEdit(null)}}>Cancel</button></div>
    </form>}
    {records.length?<div className="record-list">{records.map(r=><article className="record" key={r.id}>{r.asset?<img src={photoSrc(r)} alt={r.alt||r.title}/>:<div className="record-icon"><BookOpen/></div>}<div className="record-main"><h3>{r.title}</h3><p>{r.category}</p><p className="media-note">{r.summary}</p><span className="record-status">{snapshot?"Published content":"Test workspace"}</span></div><div className="record-actions"><button className="button outline small" disabled={busy} onClick={()=>{setEdit(r);setCreating(false);setMessage("");window.scrollTo({top:0,behavior:"smooth"})}}>Edit</button><button className="button outline small" disabled={busy} onClick={()=>{if(confirm("Remove this "+label+"?"))void save({version:1,entries:data.entries.filter(x=>x.id!==r.id)},undefined,r.asset)}}>Delete</button></div></article>)}</div>:<div className="empty-state"><h3>No {tab==="gallery"?"new photos":"posts"} yet</h3><p>{tab==="gallery"?"Existing website photographs are preserved. Add new ones here.":"Create a new foundation update."}</p></div>}
   </section>}
  </main>
 </div>;
}
