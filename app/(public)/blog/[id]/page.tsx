import {mediaUrl} from "@/lib/github-cms";
import { notFound } from "next/navigation";
import { entry } from "@/lib/foundation-server";
import { Image,PageIntro,JoinCTA } from "@/components/foundation/Public";
import type {Metadata} from "next";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const p=await entry((await params).id);return p?.kind==="blog"&&p.status==="published"?{title:p.title,description:p.summary}:{};}
export default async function BlogArticle({params}:{params:Promise<{id:string}>}){const p=await entry((await params).id);if(!p||p.kind!=="blog"||p.status!=="published")notFound();return <><PageIntro label={p.category||"Foundation journal"} title={p.title} copy={p.summary}/><div className="container section article-body">{p.asset&&<Image file={mediaUrl(p)} alt={p.alt||p.title} className="article-image"/>}<p className="media-note">{new Date(p.created).toLocaleDateString("en-IN",{dateStyle:"long",timeZone:"Asia/Kolkata"})}</p>{p.body.split(/\n\s*\n/).filter(Boolean).map((x,i)=><p key={i} style={{whiteSpace:"pre-line"}}>{x}</p>)}<a href="/blog" className="button outline">Back to blog</a></div><JoinCTA/></>}
