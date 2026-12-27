"use client";
import {useState,useEffect,useRef} from "react";
import {categories} from "@/lib/foundation";
import {X,ChevronLeft,ChevronRight,Image as Pic} from "lucide-react";

type Item={id:string;title:string;category:string;alt:string;src:string;summary:string;isSmall:boolean;width?:number;height?:number;source?:string;review?:boolean};

export default function Gallery({items,references=[]}:{items:Item[];references?:Item[]}){
 const [filter,setFilter]=useState("All");
 const [selected,setSelected]=useState<number|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const matches=(x:Item)=>filter==="All"||x.category===filter;
 const activities=items.filter(matches);
 const illustrations=references.filter(x=>!x.review&&matches(x));
 const review=references.filter(x=>x.review&&matches(x));
 const visible=[...activities,...illustrations,...review];
 useEffect(()=>{if(selected!==null)dialog.current?.showModal();else dialog.current?.close()},[selected]);
 const current=selected===null?null:visible[selected];
 const move=(n:number)=>setSelected(i=>i===null?null:(i+n+visible.length)%visible.length);
 const grid=(photos:Item[])=><div className="gallery-grid">{photos.map(p=><button key={p.id} className="gallery-card" onClick={()=>setSelected(visible.indexOf(p))}>
  <div className={"gallery-photo"+(p.isSmall?" thumbnail":"")+(p.review?" photo-review":"")}>
   <img src={p.src} alt={p.alt} loading="lazy" decoding="async" width={p.width} height={p.height}/>
  </div>
  <div className="gallery-card-info"><span className="eyebrow">{p.category}</span><h3>{p.title}</h3>
   {!p.source&&<p>{p.summary}</p>}
   {p.source&&<p className="gallery-source">{p.source}</p>}
  </div>
 </button>)}</div>;
 return <>
  <div className="filters" aria-label="Filter gallery">{["All",...categories].map(c=><button className={filter===c?"selected":""} key={c} aria-pressed={filter===c} onClick={()=>{setSelected(null);setFilter(c)}}>{c}</button>)}</div>
  <p className="result-count" aria-live="polite">{visible.length} {visible.length===1?"photo":"photos"}</p>
  {activities.length>0&&<section className="gallery-group" aria-labelledby="activity-photos"><h2 id="activity-photos">Foundation activities</h2>{grid(activities)}</section>}
  {illustrations.length>0&&<section className="gallery-group" aria-labelledby="illustrative-photos"><h2 id="illustrative-photos">Illustrative photography</h2><p className="gallery-group-note">Photographs selected to represent our areas of focus, not verified records of foundation activities.</p>{grid(illustrations)}</section>}
  {review.length>0&&<section className="gallery-group" aria-labelledby="review-photos"><h2 id="review-photos">Reference images – licensing review</h2><p className="gallery-group-note">Supplied for preview. Confirm the source and permission to publish before public use; original watermarks have been retained.</p>{grid(review)}</section>}
  {!visible.length&&<div className="empty-state"><Pic size={35}/><h2>No photos in this category yet.</h2><p>Check another category or return as new photos are added.</p><button className="button outline" onClick={()=>setFilter("All")}>Show all photos</button></div>}
  <dialog className="lightbox" ref={dialog} aria-label="Photo viewer" onCancel={()=>setSelected(null)} onClose={()=>setSelected(null)} onClick={e=>{if(e.target===dialog.current)setSelected(null)}} onKeyDown={e=>{if(e.key==="ArrowLeft")move(-1);if(e.key==="ArrowRight")move(1)}}>
   {current&&<div className="lightbox-inner"><button className="close-button" aria-label="Close image" onClick={()=>setSelected(null)}><X/></button><img src={current.src} alt={current.alt} className={current.isSmall?"original-size":""}/><h2>{current.title}</h2><p>{current.summary}</p>{current.source&&<p className="gallery-source">{current.source} · {current.review?"Licensing review pending":"Illustrative photograph"}</p>}<div className="lightbox-controls"><button aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft/></button><span>{(selected??0)+1} of {visible.length}</span><button aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button></div></div>}
  </dialog>
 </>;
}
