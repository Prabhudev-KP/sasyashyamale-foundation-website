import type {Metadata} from "next";
import {headers} from "next/headers";
import KvAdmin from "@/components/foundation/KvAdmin";
import {cmsConfigured,cmsIdentity,recoveryConfigured,reportCmsConfigIssues} from "@/lib/kv-auth";
import {listKvEntries,type KvEntry} from "@/lib/kv-cms";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Admin portal",robots:{index:false,follow:false}};
export default async function AdminPage(){
 const configured=cmsConfigured();
 if(!configured)reportCmsConfigIssues();
 const user=configured?await cmsIdentity((await headers()).get("cookie")):null;
 let entries:KvEntry[]=[];let loadError=false;
 if(user&&!user.mustChange)try{entries=await listKvEntries();}catch{loadError=true;}
 return <KvAdmin configured={configured} recoveryEnabled={configured&&recoveryConfigured()} user={user} initial={{entries}} loadError={loadError}/>;
}
