import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title:{default:"Sasya Shyamale Foundation | People. Purpose. Planet.",template:"%s | Sasya Shyamale Foundation"},
 description:"A foundation focused on education, community development, social welfare and environmental care.",
 icons:{icon:"/images/favicon.webp",apple:"/images/favicon.webp"},
 openGraph:{title:"Sasya Shyamale Foundation",description:"Building a more compassionate and sustainable future, together.",type:"website",images:[{url:"/images/hero.webp",width:1500,height:844}]},
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>;
}
