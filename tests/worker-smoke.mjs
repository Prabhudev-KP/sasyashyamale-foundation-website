// Run from repository root after npm run build: node tests/worker-smoke.mjs
// Uses isolated, synthetic D1/R2 state and a simulated local admin identity.
import {Miniflare} from 'miniflare';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const root=path.resolve('dist/server');
const files=(await fs.readdir(root,{recursive:true})).filter(f=>f.endsWith('.js')&&f!=='index.js');
const modules=['index.js',...files].map(f=>({type:'ESModule',path:path.join(root,f)}));
const mf=new Miniflare({modules,modulesRoot:root,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:'test-db'},r2Buckets:{BUCKET:'test-bucket'},bindings:{ADMIN_EMAILS:'qa@example.invalid'}});
const h={'oai-authenticated-user-id':'qa-local-test','oai-authenticated-user-email':'qa@example.invalid'};
const base='http://localhost';
const req=async(path,init)=>{if(init?.body instanceof FormData){const r=new Request(base+path,init);init={...init,headers:Object.fromEntries(r.headers),body:new Uint8Array(await r.arrayBuffer())};}return mf.dispatchFetch(base+path,init)};
const form=(x)=>{let f=new FormData();for (const [k,v] of Object.entries(x))f.set(k,v);return f};
const status=async(path,code,init)=>{const r=await req(path,init);if(r.status!==code)throw Error(path+' expected '+code+' got '+r.status+' '+(await r.text()).slice(0,500));console.log(r.status,path);return r};
const action=async(name,body)=>status('/api/admin/'+name,200,{method:'POST',headers:h,body:form(body)});
try{const db=await mf.getD1Database("DB");const sql=await fs.readFile('drizzle/0000_low_hedge_knight.sql','utf8');for(const part of sql.split('--> statement-breakpoint'))if(part.trim())await db.prepare(part.trim()).run();
 for(const route of ['/','/about','/initiatives','/gallery','/partners','/blog','/contact','/privacy','/admin']) await status(route,200);
 await status('/api/admin/data',403,{headers:{'oai-authenticated-user-id':'wrong-user','oai-authenticated-user-email':'other@example.invalid'}});
 await status('/api/admin/data',403);await status('/api/documents/no-doc',403);await status('/api/admin/save',403,{method:'POST',body:form({kind:'gallery'})});
 await status('/api/enquiry',201,{method:'POST',body:form({name:'Local QA',email:'qa@example.invalid',topic:'General enquiry',message:'synthetic test'})});
 await status('/api/enquiry',400,{method:'POST',body:form({name:'Local QA',email:'bad',topic:'General enquiry',message:'synthetic test'})});
 let photo=new File([await fs.readFile('public/images/sapling.webp')],'qa.webp',{type:'image/webp'});
 let r=await action('save',{kind:'gallery',title:'QA gallery',category:'Environment',summary:'Synthetic test',alt:'QA photo',status:'draft',file:photo});let photoid=(await r.json()).id;
 await status('/api/media/'+photoid,404);await status('/api/media/'+photoid,200,{headers:h});
 await action('save',{id:photoid,kind:'gallery',title:'QA gallery',category:'Environment',summary:'Synthetic test',alt:'QA photo',status:'published'});await status('/api/media/'+photoid,200);
 let post=await action('save',{kind:'blog',title:'QA story',category:'Environment',summary:'Synthetic blog',body:'Testing the application only.',status:'published'});let postid=(await post.json()).id;
 const blog=await status('/blog/'+postid,200);assert.ok((await blog.text()).includes('QA story'));
 const gallery=await status('/gallery',200);assert.ok((await gallery.text()).includes('QA gallery'));
 let doc=new File([new TextEncoder().encode('%PDF-1.4\n%QA TEST ONLY\n%%EOF')],'qa-private.pdf',{type:'application/pdf'});let d=await action('save',{kind:'document',title:'QA document',file:doc});let docid=(await d.json()).id;
 await status('/api/media/'+docid,404);await status('/api/documents/'+docid,403);let downloaded=await status('/api/documents/'+docid,200,{headers:h});assert.ok(downloaded.headers.get('content-disposition').includes('qa-private.pdf'));
 let data=await status('/api/admin/data',200,{headers:h});const records=await data.json();assert.equal(records.entries.length,3);assert.equal(records.enquiries.length,1);
 await action('enquiry',{id:records.enquiries[0].id,status:'addressed'});
 await action('delete',{id:photoid});await status('/api/media/'+photoid,404);
 for(const id of [docid,postid])await action('delete',{id});
 await action('delete-enquiry',{id:records.enquiries[0].id});
 console.log('PASS: anonymous denial, valid/invalid enquiries, image draft/publication/edit/delete, article save, PDF private upload/download, admin data access, enquiry moderation.');
}finally{await mf.dispose();}
