import Header from "@/components/foundation/Header";
import { Footer } from "@/components/foundation/Public";
export default function PublicLayout({children}:{children:React.ReactNode}){
 return <><a className="skip" href="#main">Skip to content</a><Header/><main id="main">{children}</main><Footer/></>;
}
