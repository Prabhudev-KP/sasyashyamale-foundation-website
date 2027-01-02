// Run after npm run build in the default public preview mode.
import {Miniflare} from 'miniflare';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const root=path.resolve('dist/server');
const cfg=JSON.parse(await fs.readFile(path.join(root,'wrangler.json'),'utf8'));
assert.deepEqual(cfg.d1_databases,[]);
assert.deepEqual(cfg.r2_buckets,[]);
assert.equal(cfg.vars.FOUNDATION_PUBLIC_PREVIEW,'1');
const files=(await fs.readdir(root,{recursive:true})).filter(f=>f.endsWith('.js')&&f!=='index.js');
const modules=['index.js',...files].map(f=>({type:'ESModule',path:path.join(root,f)}));
const mf=new Miniflare({modules,modulesRoot:root,compatibilityDate:cfg.compatibility_date,compatibilityFlags:cfg.compatibility_flags,bindings:{...cfg.vars,ADMIN_EMAILS:'qa@example.invalid'}});
const headers={'oai-authenticated-user-id':'test','oai-authenticated-user-email':'qa@example.invalid'};
const check=async(route,expected,init)=>{const r=await mf.dispatchFetch('http://localhost'+route,init);assert.equal(r.status,expected,route);console.log(r.status,route);return r};
try{
 for(const route of ['/','/about','/initiatives','/gallery','/partners','/blog','/contact','/privacy','/admin']) {
  const r=await check(route,200);const html=await r.text();
  if(route==='/contact')assert.match(html,/Test deployment: use dummy details only/);
  if(route==='/admin')assert.match(html,/GitHub content management/);
  if(route==='/gallery')assert.match(html,/photography\//);
 }
 const databaseAdmin=await check('/admin/database',200);assert.match(await databaseAdmin.text(),/Database administration is disabled/);
 const manifest=JSON.parse(await fs.readFile('content/github-cms.json','utf8'));
 for(const item of manifest.entries){
  const list=await check(item.kind==='gallery'?'/gallery':'/blog',200);
  const html=await list.text();assert.ok(html.includes(item.id)||html.includes(item.title.replace(/&/g,'&amp;')));
  if(item.asset)assert.ok((await fs.stat(path.join('dist/client',item.asset.slice(1)))).isFile());
  if(item.kind==='blog'){const article=await check('/blog/'+item.id,200);assert.match(await article.text(),/<h1/);}
 }
 await check('/api/admin/data',403,{headers});
 await check('/api/admin/save',403,{method:'POST',headers});
 await check('/api/documents/no-doc',403,{headers});
 await check('/api/media/no-media',404);
 await check('/blog/no-post',404);
 const response=await check('/api/enquiry',503,{method:'POST',headers});
 assert.match(await response.text(),/No data was saved/);
 for (const file of ['favicon.ico','apple-touch-icon.png','images/favicon.webp']) {
  assert.deepEqual(await fs.readFile(path.join('dist/client',file)),await fs.readFile(path.join('public',file)));
 }
 console.log('PASS: storage-free routes, bundled favicon, private backend protection and no enquiry collection.');
}finally{await mf.dispose();}
