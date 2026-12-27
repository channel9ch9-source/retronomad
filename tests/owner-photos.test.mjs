import test from "node:test";
import assert from "node:assert/strict";
import {grantPhotos,readPhoto} from "../backend/owner-photos.js";
const session={tokenHash:"fixture-session"};
const url=i=>"https://i.ebayimg.com/images/"+i+".jpg";
const row=i=>({tier:"NEEDS_REVIEW",imageUrl:url(i),gallery:[url(i),url(i+10)]});
test("bounded photo grants skip excluded and untrusted images and distribute across copies",async()=>{
 const candidates=[{...row(0),tier:"EXCLUDED"},{tier:"NEEDS_REVIEW",imageUrl:"https://i.ebayimg.com.invalid/a"},...Array.from({length:55},(_,i)=>row(i+1))];
 await grantPhotos({candidates},session);
 assert.deepEqual(candidates.flatMap(r=>r.photoGrants||[]).map(g=>g.url),Array.from({length:50},(_,i)=>url(i+11)));
 const candidate={...row(1),gallery:Array.from({length:12},(_,i)=>url(i+1))};
 await grantPhotos({candidate},session);
 assert.equal(candidate.photoGrants.length,8);
 assert.equal(candidate.photoGrants[0].url,url(1));
});
test("invalid, foreign and expired grants cannot fetch and valid images cannot redirect or be cached",async t=>{
 t.mock.timers.enable({apis:["Date"],now:1000});
 const candidate=row(1);
 await grantPhotos({candidate},session);
 const grant=candidate.photoGrants[0];
 let calls=0;
 const load=async(u,options)=>{
  calls++;assert.equal(u,url(1));assert.equal(options.redirect,"manual");
  return new Response("image",{headers:{"content-type":"image/jpeg"}});
 };
 for(const bad of [{...grant,url:url(2)},{...grant,expires:1234},{...grant,signature:""}])
  assert.equal((await readPhoto(bad,session,load)).status,404);
 assert.equal((await readPhoto(grant,{tokenHash:"other"},load)).status,404);
 assert.equal(calls,0);
 const response=await readPhoto(grant,session,load);
 assert.equal(response.status,200);
 assert.equal(response.headers.get("cache-control"),"private, no-store");
 for(const invalid of [new Response("html"),new Response(new Uint8Array(4194305),{headers:{"content-type":"image/png"}}),Response.redirect(url(3))])
  assert.equal((await readPhoto(grant,session,async()=>invalid)).status,404);
 t.mock.timers.tick(300001);
 assert.equal((await readPhoto(grant,session,load)).status,404);
 assert.equal(calls,1);
});

test("one cover for release marks or one alternate view for booklet checks",async()=>{
 const candidates=[{...row(1),photoGap:"platinum"},{...row(2),anyEdition:{photoGap:"pal"}},{...row(3),photoGap:"manual"}];
 await grantPhotos({candidates},session);
 assert.deepEqual(candidates.flatMap(r=>r.photoGrants.map(g=>g.url)),[url(1),url(2),url(13)]);
});
