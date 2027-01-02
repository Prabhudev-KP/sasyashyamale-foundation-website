import type {Metadata} from "next";
import {headers} from "next/headers";
import KvAdmin from "@/components/foundation/KvAdmin";
import {cmsConfigured,cmsSession} from "@/lib/kv-auth";
import {listKvEntries,type KvEntry} from "@/lib/kv-cms";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Admin portal",robots:{index:false,follow:false}};
export default async function AdminPage(){
 const configured=cmsConfigured();
 const authenticated=configured&&await cmsSession((await headers()).get("cookie"));
 let entries:KvEntry[]=[];let loadError=false;
 if(authenticated)try{entries=await listKvEntries();}catch{loadError=true;}
 return <KvAdmin configured={configured} authenticated={authenticated} initial={{entries}} loadError={loadError}/>;
}
