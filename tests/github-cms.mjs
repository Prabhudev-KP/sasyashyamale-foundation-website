import assert from "node:assert/strict";
import {GithubCms,parseCms,inspectImage,mediaUrl,CMS_REPO,CMS_CONTENT_PATH} from "../lib/github-cms.ts";

const demoToken="unit-test-placeholder-not-a-real-token";
const id="cms-11111111-1111-4111-8111-111111111111";
const image=await inspectImage(new File([Uint8Array.from([137,80,78,71,13,10,26,10,0])],"test.png",{type:"image/png"}),id);
const now="2027-01-02T00:00:00.000Z";
const entry={id,kind:"gallery",title:"Sample photo",category:"Education",summary:"Test sample",body:"",alt:"Sample image",asset:image.path,mime:image.mime,filename:image.filename,size:image.size,status:"published",created:now,updated:now};
assert.equal(mediaUrl(entry),image.path);
assert.equal(mediaUrl({id:"old-id",asset:"internal-object-id"}),"/api/media/old-id");
assert.throws(()=>parseCms({version:1,entries:[{...entry,kind:"document"}]}));
assert.throws(()=>parseCms({version:1,entries:[{...entry,asset:"https://example.invalid/"}]}));
assert.throws(()=>parseCms({version:1,entries:[{...entry,status:"draft"}]}));
await assert.rejects(()=>inspectImage(new File(["not an image"],"wrong.png"),id));
let head="head-a",tree="tree-a",data={version:1,entries:[]};
let pendingTree,pendingCommit;
const calls=[];
const mock=async(url,init)=>{
 assert.ok(url.startsWith("https://api.github.com/repos/"+CMS_REPO+"/"));
 assert.equal(init.headers.Authorization,"Bearer "+demoToken);
 const route=url.split(CMS_REPO)[1];
 const body=init.body?JSON.parse(init.body):null;
 calls.push({route,method:init.method,body});
 if(route==="/git/ref/heads/main")return Response.json({object:{sha:head}});
 if(route.startsWith("/git/commits/"))return Response.json({tree:{sha:tree}});
 if(route.startsWith("/contents/"+CMS_CONTENT_PATH))return Response.json({encoding:"base64",content:Buffer.from(JSON.stringify(data)).toString("base64")});
 if(route==="/git/blobs"){assert.equal(body.encoding,"base64");return Response.json({sha:"new-blob"});}
 if(route==="/git/trees"){assert.equal(body.base_tree,tree);pendingTree=body.tree;return Response.json({sha:"next-tree"});}
 if(route==="/git/commits"){assert.deepEqual(body.parents,[head]);pendingCommit="next-"+calls.length;return Response.json({sha:pendingCommit});}
 if(route==="/git/refs/heads/main"){
  assert.equal(body.force,false);assert.equal(body.sha,pendingCommit);
  data=JSON.parse(pendingTree.find(e=>e.path===CMS_CONTENT_PATH).content);head=pendingCommit;tree="next-tree";
  return Response.json({object:{sha:head}});
 }
 throw Error("Unexpected mock route "+route);
};
const client=new GithubCms(demoToken,mock);
const first=await client.load();
const created=await client.save(first,{version:1,entries:[entry]},image);
assert.equal(created.data.entries[0].title,"Sample photo");
assert.ok(pendingTree.some(e=>e.path==="public"+image.path&&e.sha==="new-blob"));
const edited=await client.save(created,{version:1,entries:[{...entry,title:"Updated photo"}]});
assert.equal(edited.data.entries[0].title,"Updated photo");
assert.equal(pendingTree.length,1);
const deleted=await client.save(edited,{version:1,entries:[]},undefined,entry.asset);
assert.equal(deleted.data.entries.length,0);
assert.ok(pendingTree.some(e=>e.path==="public"+entry.asset&&e.sha===null));
const before=calls.length;
await assert.rejects(()=>client.save(first,{version:1,entries:[]}),/repository changed/i);
assert.equal(calls.length,before+1);
await assert.rejects(()=>new GithubCms(demoToken,async()=>Response.json({}, {status:403})).load(),/refused access/i);
console.log("PASS: manifest validation, image checks, atomic mock GitHub create/edit/delete, conflict protection and denied token handling.");
