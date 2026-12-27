"use client";
import { useState } from "react";
import {usePathname} from "next/navigation";
import {nav} from "@/lib/foundation";
import {Menu,X} from "lucide-react";
export default function Header(){
 const [open,setOpen]=useState(false);const path=usePathname();
 const active=(href:string)=>href==="/"?path==="/":path.startsWith(href);
 return <header className="site-header"><div className="container nav-wrap">
 <a href="/" className="brand" aria-label="Sasya Shyamale Foundation home"><img src="/images/primary-horizontal.webp" alt="Sasya Shyamale Foundation" width="1907" height="601"/></a>
 <button className="menu-toggle" aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="nav" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
 <nav id="nav" aria-label="Main navigation" className={open?"nav open":"nav"}>{nav.map(n=><a key={n.href} className={active(n.href)?"active":""} aria-current={active(n.href)?"page":undefined} href={n.href} onClick={()=>setOpen(false)}>{n.label}</a>)}</nav>
 <a className="button small nav-cta" href="/contact?topic=Volunteering">Get involved</a>
 </div></header>
}
