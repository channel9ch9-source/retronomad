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

test("lead with a cover for release marks or an alternate for contents, then use spare views",async()=>{
 const candidates=[{...row(1),photoGap:"platinum"},{...row(2),anyEdition:{photoGap:"pal"}},{...row(3),photoGap:"manual"}];
 await grantPhotos({candidates},session);
 assert.deepEqual(candidates.map(r=>r.photoGrants.map(g=>g.url)),[[url(1),url(11)],[url(2),url(12)],[url(13),url(3)]]);
});

test("strict edition cover gets a slot even on an oversubscribed Any edition page",async()=>{
 const broad={...row(90),tier:"LIKELY_MATCH",strictEdition:{photoGap:"platinum"}};
 const candidates=[...Array.from({length:51},(_,i)=>({...row(i),completeness:"unknown"})),broad];
 await grantPhotos({candidates},session);
 assert.equal(candidates.flatMap(r=>r.photoGrants||[]).length,50);
 assert.deepEqual(broad.photoGrants.map(g=>g.url),[url(90)]);
 assert.equal(candidates.filter(r=>r.photoGrants).length,50);
});

test("spare views preserve first checks, deep scan capacity and unique URLs per copy",async()=>{
 const candidates=Array.from({length:5},(_,i)=>({...row(i),photoGap:"manual"}));
 candidates.push({...row(10),completeness:"unknown",gallery:[url(10),url(11),url(11),url(12)]});
 candidates.push({...row(13),completeness:"unknown",gallery:[url(13),url(13)]},row(14),row(15));
 await grantPhotos({candidates},session);
 assert.deepEqual(candidates.map(r=>r.photoGrants.length),[2,1,1,1,1,2,1,1,1]);
 assert.deepEqual(candidates[5].photoGrants.map(g=>g.url),[url(11),url(12)]);
});

test("spare slots pair main and alternate on contents-only copies before wider reviews",async()=>{
 const candidates=Array.from({length:40},(_,i)=>({
  ...row(i),itemId:String(i),gallery:undefined,completeness:"unknown",
  ...(i<3?{photoGap:"pal"}:i>=33?{contentsOnlyReview:true}:{})
 }));
 const summaries=new Map(candidates.map((r,i)=>[r.itemId,[url(i),url(i+100),url(i+200)]]));
 await grantPhotos({candidates},session,summaries);
 assert.equal(candidates.flatMap(r=>r.photoGrants).length,50);
 for(const [i,r] of candidates.entries()){
  const expected=i<3?[url(i),url(i+100)]:i>=33?[url(i+100),url(i)]:[url(i+100)];
  assert.deepEqual(r.photoGrants.map(g=>g.url),expected);
 }
});

test("alternate edition contents shortlist keeps a slot without displacing a PAL check",async()=>{
 const candidates=Array.from({length:51},(_,i)=>({...row(i),completeness:"unknown"}));
 candidates.push({...row(90),anyEdition:{contentsOnlyReview:true}},{...row(91),photoGap:"pal"});
 await grantPhotos({candidates},session);
 assert.deepEqual(candidates.at(-2).photoGrants.map(g=>g.url),[url(100)]);
 assert.deepEqual(candidates.at(-1).photoGrants.map(g=>g.url),[url(91)]);
 assert.equal(candidates.filter(r=>r.photoGrants).length,50);
});
