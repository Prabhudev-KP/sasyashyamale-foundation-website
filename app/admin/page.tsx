import type {Metadata} from "next";
import GithubAdmin from "@/components/foundation/GithubAdmin";
import manifest from "@/content/github-cms.json";
import {parseCms} from "@/lib/github-cms";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Admin portal",robots:{index:false,follow:false}};
export default function AdminPage(){return <GithubAdmin initial={parseCms(manifest)}/>;}
