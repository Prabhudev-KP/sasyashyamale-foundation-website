import { BookOpen, HeartHandshake, Leaf, UsersRound, Sprout } from "lucide-react";
import { Image } from "@/components/foundation/Public";
import HomeHero from "@/components/foundation/HomeHero";
import { initiatives } from "@/lib/foundation";

const focus = [
 { id: "environment", icon: Leaf, headline: "Protect our natural world", text: "Nurturing greener spaces and responsible stewardship." },
 { id: "education", icon: BookOpen, headline: "Open doors to learning", text: "Supporting education and opportunities to grow." },
 { id: "community", icon: UsersRound, headline: "Build stronger communities", text: "Encouraging skills, participation and shared opportunity." },
 { id: "welfare", icon: HeartHandshake, headline: "Care for one another", text: "Promoting dignity, inclusion and compassionate support." },
];

export default function Home(){
 return <div className="home-v2">
  <HomeHero/>

  <nav className="container home-work-bar" aria-labelledby="home-work-label">
   <h2 className="work-bar-intro" id="home-work-label">Our areas of focus</h2>
   {focus.map(({id,icon:Icon})=>{const item=initiatives.find(i=>i.id===id)!;return <a key={id} href={"/initiatives#"+id}><Icon size={25} strokeWidth={1.6}/><span>{item.title}</span></a>})}
  </nav>

  <section className="container home-intro">
   <div className="home-intro-title">
    <p className="home-label">Sasya Shyamale Foundation</p>
    <h2>Small steps.<br/><em>Meaningful change.</em></h2>
   </div>
   <div className="home-intro-copy">
    <p>We believe opportunity, dignity and a healthy environment go hand in hand. Our focus is to make a positive difference through education, community development, social welfare and care for our planet.</p>
    <a href="/about" className="home-inline-link">Discover our story</a>
   </div>
  </section>

  <section className="home-focus-section">
   <div className="container">
    <div className="home-section-heading">
     <div><p className="home-label">Our initiatives</p><h2>Hope takes many forms.</h2></div>
     <a href="/initiatives" className="button outline home-button">All initiatives</a>
    </div>
    <div className="home-initiative-grid">
     {focus.map(({id,icon:Icon,headline,text})=>{const item=initiatives.find(i=>i.id===id)!;return <a className={"home-initiative home-initiative-"+id} href={"/initiatives#"+id} key={id}>
      <Image file={item.image} alt={item.photo.alt} width={item.photo.width} height={item.photo.height} className="home-initiative-photo"/>
      <div className="home-initiative-shade"/>
      <div className="home-initiative-content"><span className="home-initiative-icon"><Icon size={20} strokeWidth={1.7}/></span><p className="home-initiative-category">{item.title}</p><h3>{headline}</h3><p className="home-initiative-description">{text}</p></div>
     </a>})}
    </div>
    <p className="home-media-note">Illustrative photographs represent our areas of focus; they are not records of foundation activities.</p>
   </div>
  </section>

  <section className="container home-activity">
   <div className="home-activity-copy">
    <p className="home-label">From our gallery</p>
    <h2>Moments that<br/>bring us together.</h2>
    <p>Discover photographs shared by the foundation and follow our journey through community stories and activities.</p>
    <a href="/gallery" className="button home-button">View the gallery</a>
   </div>
   <a href="/gallery" className="home-activity-main">
    <Image file="lamp" width={960} height={720} alt="Guests gather on stage for a ceremonial lamp lighting"/>
    <div><h3>Lighting the lamp</h3><span>Community development</span></div>
   </a>
   <a href="/gallery" className="home-activity-small">
    <div className="home-activity-thumbnail"><Image file="sapling" width={206} height={206} alt="Volunteer watering a young sapling outdoors"/></div>
    <div><h3>Caring for a sapling</h3><span>Environment</span></div>
   </a>
  </section>

  <section className="home-partner-section">
   <div className="container home-partner-grid">
    <div><p className="home-label">Our partner</p><h2>Stronger together.</h2><p>Collaboration helps give our work the practical support it needs.</p></div>
    <a href="/partners#storage" className="home-partner-card">
      <img src="/images/urban-logo.webp" alt="Urban Self Storage" width={420} height={73} loading="lazy"/>
      <div><h3>Urban Self Storage</h3><p>Storage & logistics partner</p><span className="home-inline-link">Learn about our partner</span></div>
    </a>
   </div>
  </section>

  <section className="container home-involve">
   <div className="home-involve-main">
    <div className="home-involve-copy">
     <div className="home-involve-title"><Sprout size={27} strokeWidth={1.6} aria-hidden="true"/><h2>Be part of something good.</h2></div>
     <p>Bring your time, ideas or support to our shared purpose.</p>
    </div>
    <a href="/contact?topic=Volunteering" className="button accent home-button">Get involved</a>
   </div>
   <div className="home-involve-blog">
    <div className="home-involve-copy">
     <p className="home-label">Stay connected</p>
     <h3>News and stories</h3>
     <p>Follow the foundation’s updates and perspectives.</p>
    </div>
    <a href="/blog" className="home-inline-link">Explore our blog</a>
   </div>
  </section>
 </div>;
}
