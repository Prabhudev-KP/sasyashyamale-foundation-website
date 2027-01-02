import {spawnSync} from "node:child_process";
import {existsSync,readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const [command,...args]=process.argv.slice(2);
const configPath="dist/server/wrangler.json";
const localId="00000000000000000000000000000001";
const env={...process.env,FOUNDATION_HOSTING_MODE:"kv"};
const wrangler=["--import","./scripts/sites-env.mjs","./node_modules/wrangler/bin/wrangler.js"];
function run(argv){
 const result=spawnSync(process.execPath,argv,{cwd:root,env,stdio:"inherit"});
 if(result.error)throw result.error;
 process.exit(result.status??1);
}
function file(path){return new URL("../"+path,import.meta.url);}
function requireKvBuild(){
 if(!existsSync(file(configPath))||!existsSync(file("dist/server/index.js"))||!existsSync(file("dist/client")))throw Error("Build first with npm run build:kv (or build:kv:local for local testing).");
 const c=JSON.parse(readFileSync(file(configPath),"utf8"));
 const v=c.vars||{},k=c.kv_namespaces||[],r=c.ratelimits||[];
 const nonEmpty=x=>Array.isArray(x)?x.length>0:x&&typeof x==="object"?Object.values(x).some(nonEmpty):Boolean(x);
 const blocked=["d1_databases","r2_buckets","services","durable_objects","queues","hyperdrive","vectorize","secrets_store_secrets","analytics_engine_datasets","workflows","ai","ai_search","ai_search_namespaces","browser","dispatch_namespaces","send_email","mtls_certificates","pipelines","vpc_services","vpc_networks","unsafe","worker_loaders"];
 if(v.FOUNDATION_PUBLIC_PREVIEW!=="1"||v.FOUNDATION_KV_CMS!=="1"||Object.keys(v).length!==2||k.length!==1||k[0].binding!=="CMS_KV"||! /^[a-f0-9]{32}$/.test(k[0].id)||r.length!==1||r[0].name!=="CMS_LOGIN_LIMITER"||r[0].simple?.limit!==5||r[0].simple?.period!==60||blocked.some(x=>nonEmpty(c[x])))throw Error("Refusing unexpected or non-KV build. Rebuild in KV mode.");
 return k[0].id;
}
if(command==="build"||command==="local-build"){
 if(args.length)throw Error("Unexpected build arguments.");
 if(command==="local-build")env.CMS_KV_NAMESPACE_ID=localId;
 else if(!/^[a-f0-9]{32}$/.test(env.CMS_KV_NAMESPACE_ID||"")||env.CMS_KV_NAMESPACE_ID===localId)throw Error("Set CMS_KV_NAMESPACE_ID to your real Cloudflare KV namespace ID (Workers Build variable).");
 run(["scripts/run-framework.mjs","build"]);
}
if(!["start","deploy","dry-run","secrets"].includes(command))throw Error("Unsupported KV command.");
const id=requireKvBuild();
if(command==="start"){
 if(args.length||!existsSync(file(".dev.vars.kv")))throw Error("Run npm run kv:credentials first; then preview:kv without extra arguments.");
 run([...wrangler,"dev","--config",configPath,"--local","--env-file",fileURLToPath(file(".dev.vars.kv")),"--persist-to",".wrangler/kv-state","--ip","127.0.0.1","--inspector-port","0"]);
}
if(args.length&&!(args.length===2&&args[0]==="--name"&&/^[a-z0-9][a-z0-9-]*$/.test(args[1])))throw Error("Only --name <worker-name> is supported.");
if(command!=="dry-run"&&id===localId)throw Error("Local test namespace cannot be deployed. Build again with your actual namespace ID.");
if(command==="secrets"){
 if(!args.length||!existsSync(file(".dev.vars.kv")))throw Error("Generate credentials, build with real namespace and specify --name <worker-name>.");
 run([...wrangler,"secret","bulk",fileURLToPath(file(".dev.vars.kv")),"--config",configPath,...args]);
}
run([...wrangler,"deploy","--config",configPath,...(command==="dry-run"?["--dry-run"]:[]),...args]);
