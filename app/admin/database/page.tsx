import { adminState,adminData,databaseAdminEnabled } from "@/lib/foundation-server";
import { chatGPTSignInPath,chatGPTSignOutPath } from "@/app/chatgpt-auth";
import AdminDashboard from "@/components/foundation/AdminDashboard";
import {LockKeyhole,ShieldCheck} from "lucide-react";
import type {Metadata} from "next";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Admin portal",robots:{index:false,follow:false}};
export default async function AdminPage(){
 const state=await adminState();
 if(!state.authorized)return <main className="auth-page"><div className="auth-card"><a href="/"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a><span className="icon-circle"><LockKeyhole size={27}/></span><h1>Foundation admin</h1><p>Authorised administrators only. Manage gallery images, blog posts, private documents and enquiries.</p>{!state.configured?<div className="form-message">{!databaseAdminEnabled()?"Database administration is disabled in this public test deployment. Use the website administrator login for public content.":"Administrator access has not been configured. Contact the website owner to activate an authorised account."}</div>:state.user?<div className="form-message">Your signed-in account is not authorised for the admin portal.</div>:<a className="button" target="_top" href={chatGPTSignInPath("/admin/database")}>Sign in with ChatGPT</a>}{state.user&&<a className="button outline" target="_top" href={chatGPTSignOutPath("/admin/database")}>Sign out</a>}<a href="/admin" className="button outline">Open administrator login</a><a href="/" className="text-link">Return to website</a></div></main>;
 const data=await adminData();
 return <AdminDashboard initial={data} userEmail={state.user!.email} signOut={chatGPTSignOutPath("/")}/>;
}
