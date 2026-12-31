"use client";
import { useEffect, useRef, useState } from "react";
import {usePathname} from "next/navigation";
import {nav} from "@/lib/foundation";
import {Menu,X} from "lucide-react";
export default function Header(){
 const [open,setOpen]=useState(false);const path=usePathname();
 const toggle=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  function closeOnEscape(event:KeyboardEvent){if(event.key==="Escape"){setOpen(false);toggle.current?.focus();}}
  const desktop=window.matchMedia("(min-width: 1101px)");
  const closeOnDesktop=()=>{if(desktop.matches)setOpen(false);};
  document.addEventListener("keydown",closeOnEscape);
  desktop.addEventListener("change",closeOnDesktop);
  return ()=>{document.removeEventListener("keydown",closeOnEscape);desktop.removeEventListener("change",closeOnDesktop);};
 },[open]);
 const active=(href:string)=>href==="/"?path==="/":path.startsWith(href);
 return <header className="site-header"><div className="container nav-wrap">
 <a href="/" className="brand" aria-label="Sasya Shyamale Foundation home"><img src="/images/primary-horizontal.webp?v=2" alt="Sasya Shyamale Foundation" width="2048" height="512"/></a>
 <button ref={toggle} className="menu-toggle" aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="nav" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
 <nav id="nav" aria-label="Main navigation" className={open?"nav open":"nav"}>{nav.map(n=><a key={n.href} className={active(n.href)?"active":""} aria-current={active(n.href)?"page":undefined} href={n.href} onClick={()=>setOpen(false)}>{n.label}</a>)}<a className="button nav-mobile-cta" href="/contact?topic=Volunteering" onClick={()=>setOpen(false)}>Get involved</a></nav>
 <a className="button small nav-cta" href="/contact?topic=Volunteering">Get involved</a>
 </div></header>
}
