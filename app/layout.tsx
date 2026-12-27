import type { Metadata, Viewport } from "next";
import "./globals.css";
export const viewport: Viewport = {width:"device-width",initialScale:1};
export const metadata: Metadata = {
 title:{default:"Sasya Shyamale Foundation | People. Purpose. Planet.",template:"%s | Sasya Shyamale Foundation"},
 description:"A foundation focused on education, community development, social welfare and environmental care.",
 icons:{icon:"/images/favicon.webp",apple:"/images/favicon.webp"},
 openGraph:{title:"Sasya Shyamale Foundation",description:"Building a more compassionate and sustainable future, together.",type:"website",images:[{url:"/images/home-hero.webp",width:1536,height:1024}]},
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>;
}
