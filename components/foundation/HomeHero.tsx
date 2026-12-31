"use client";

import {useEffect,useState} from "react";
import {photography} from "@/lib/photography";
import {ChevronLeft,ChevronRight,Pause,Play} from "lucide-react";

const garden=photography["garden-livelihoods"];
const landscape=photography["rural-landscape"];
const slides = [
 {file:"/images/leadership-community-hero.webp",width:2048,height:1152,label:"Leadership and community",alt:"Collage of community and leadership meetings with plants presented as gifts",credit:"Foundation photo collage",position:undefined},
 {file:"/images/home-hero.webp",width:1536,height:1024,label:"Environmental care",alt:"Illustration of hands nurturing a young tree seedling in a green woodland",credit:"AI illustration",position:undefined},
 {file:garden.src,width:garden.width,height:garden.height,label:"Community development",alt:garden.alt,credit:"Illustrative photograph",position:"70% 52%"},
 {file:landscape.src,width:landscape.width,height:landscape.height,label:"Land and water",alt:landscape.alt,credit:"Illustrative photograph",position:"60% 50%"},
];

export default function HomeHero(){
 const [requested,setRequested]=useState(0);
 const [displayed,setDisplayed]=useState(0);
 const [loaded,setLoaded]=useState<number[]>([0]);
 const [visited,setVisited]=useState<number[]>([0]);
 const [playing,setPlaying]=useState(false);
 useEffect(()=>{
   const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
   setPlaying(!preference.matches);
   const reduced=()=>{if(preference.matches)setPlaying(false)};
   preference.addEventListener("change",reduced);
   return ()=>preference.removeEventListener("change",reduced);
 },[]);
 useEffect(()=>{
   if(!playing)return;
   const timer=window.setInterval(()=>{if(!document.hidden)setRequested(index=>(index+1)%slides.length)},6500);
   return ()=>window.clearInterval(timer);
 },[playing]);
 useEffect(()=>{
   setVisited(previous=>previous.includes(requested)?previous:[...previous,requested]);
   if(loaded.includes(requested))setDisplayed(requested);
 },[requested,loaded]);
 const choose=(index:number)=>{
   setPlaying(false);
   setRequested(index);
 };
 const move=(direction:number)=>choose((requested+direction+slides.length)%slides.length);
 return <section className="home-hero" aria-labelledby="home-title" aria-roledescription="carousel"
    onFocusCapture={event=>{if(!(event.target as HTMLElement).closest(".hero-play"))setPlaying(false)}}>
   {slides.map((slide,index)=>visited.includes(index)&&<img key={slide.file}
     className={"home-hero-photo"+(displayed===index?" is-active":"")}
     src={slide.file} style={{objectPosition:slide.position}} alt={slide.alt} aria-hidden={displayed!==index}
     width={slide.width} height={slide.height} decoding="async" loading="eager" fetchPriority={index===0?"high":"auto"}
     onLoad={()=>setLoaded(previous=>previous.includes(index)?previous:[...previous,index])}
     onError={()=>{if(index!==0){setRequested(current=>current===index?displayed:current);setPlaying(false);}}}
   />)}
   <div className="home-hero-shade"/>
   <div className="home-hero-content container">
    <div className="home-hero-inner">
     <p className="home-kicker"><span/> People. Purpose. Planet.</p>
     <h1 id="home-title">A future we<br/> <em>grow together.</em></h1>
     <p className="home-hero-description">Working towards a world where every person has the opportunity to thrive, communities stand together, and nature is cared for.</p>
     <div className="home-hero-actions">
      <a href="/initiatives" className="button accent home-button">Explore our work</a>
      <a href="/contact?topic=Volunteering" className="home-hero-secondary">Get involved</a>
     </div>
    </div>
    <div className="hero-slideshow-bottom">
     <div className="hero-slideshow-controls" role="group" aria-label="Hero slideshow controls">
      <button type="button" className="hero-control" aria-label="Previous slide" onClick={()=>move(-1)}><ChevronLeft size={21} aria-hidden="true"/></button>
      <div className="hero-slide-dots" role="group" aria-label="Choose slide">
       {slides.map((slide,index)=><button type="button" key={slide.file} className={"hero-slide-dot"+(index===displayed?" active":"")} aria-label={"Show slide "+(index+1)+": "+slide.label} aria-pressed={index===displayed} onClick={()=>choose(index)}><span/></button>)}
      </div>
      <button type="button" className="hero-control" aria-label="Next slide" onClick={()=>move(1)}><ChevronRight size={21} aria-hidden="true"/></button>
      <button type="button" className="hero-control hero-play" aria-label={playing?"Pause slideshow":"Play slideshow"} title={playing?"Pause slideshow":"Play slideshow"} onClick={()=>setPlaying(value=>!value)}>{playing?<Pause size={17} aria-hidden="true"/>:<Play size={17} aria-hidden="true"/>}</button>
     </div>
     <span className="hero-slide-status" aria-live={playing?"off":"polite"} aria-atomic="true">{displayed+1} of {slides.length} · {slides[displayed].label}</span>
     <span className="home-hero-credit">{slides[displayed].credit}</span>
    </div>
   </div>
  </section>;
}
