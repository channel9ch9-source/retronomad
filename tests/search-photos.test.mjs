import test from "node:test";
import assert from "node:assert/strict";
import {photoReport,photoPreview,authorizedPixels} from "../scripts/search-photos.mjs";

const target={game:"Metal Gear Solid 2: Sons of Liberty",platform:"PS2",completeness:"cib",editionPreference:"original"};
const offer=()=>({tier:"NEEDS_REVIEW",completeness:"unknown",itemId:"sample",imageUrl:"https://i.ebayimg.com/1"});
const frame={artwork:["booklet","disc"],marks:[],discLabelNumbers:[],serials:[],languages:[],barcodes:[]};
const licensed={...target,source:"licensed-api-images",imageAnalysisRightsConfirmed:true};
test("photo clues influence review order only and a missing observation cannot imply missing contents",()=>{
 const row=offer();
 const both=photoReport(target,row,[frame,null]);
 assert.equal(both.priority,2);
 assert.equal(both.read,1);
 assert.equal(both.total,2);
 assert.equal(row.tier,"NEEDS_REVIEW");
 assert.equal(row.completeness,"unknown");
 assert.equal(photoReport(target,row,[null]).priority,0);
 assert.equal(photoReport(target,{...row,completeness:"no_manual"},[frame]).priority,0);
 assert.equal(photoReport({...target,completeness:"manual-optional"},row,[frame]).priority,1);
 const box=photoReport(target,row,[{...frame,barcodes:["4012927021163"],languages:["en"],serials:["SLES-50383"]}]);
 assert.match(box.notes[0],/one observed PAL package/);
 assert.match(box.notes[0],/possible serial SLES-50383/);
 assert.ok(photoReport(target,row,[{...frame,barcodes:["0711719737025"]}]).conflict);
 assert.ok(photoReport(target,row,[{...frame,marks:["PLATINUM"]}]).conflict);
 assert.ok(photoReport(target,row,[{...frame,marks:["NTSC-J"]}]).conflict);
});
test("configured sample binds inference to the right candidate and game on search and detail",async()=>{
 const config={...target,source:"original-test-fixture",offers:[
  {title:"A",itemPrice:15,photos:["first","second"]},{title:"B",itemPrice:20,photos:["third"]}]};
 const service=await photoPreview(config,false,async job=>{
  assert.deepEqual(job.photos,["first","second","third"]);return [null,frame,null];
 });
 const [a,b]=service.rows(target).map(r=>({...offer(),itemId:r.externalId}));
 const data={candidates:[b,a]};
 await service.annotate(data,{...target,platform:"Dreamcast"});
 assert.ok(!a.photoReview);
 await service.annotate(data,target);
 assert.equal(b.photoReview.read,0);
 assert.equal(a.photoReview.priority,2);
 assert.match(a.photoReview.notes[0],/^Photo 2/);
 const detail={...offer(),itemId:a.itemId};
 await service.annotate({candidate:detail},target);
 assert.deepEqual(detail.photoReview,a.photoReview);
});
test("licensed adapter is off by default, caps work, skips exclusions and keeps gaps in gallery order",async()=>{
 await assert.rejects(photoPreview({...licensed,imageAnalysisRightsConfirmed:false},true));
 await assert.rejects(photoPreview(licensed,false));
 const calls=[];
 const service=await photoPreview(licensed,true,async job=>job.photos.map(()=>frame),async url=>{
  calls.push(url);if(url==="broken")throw Error();return "fixture";
 });
 const excluded={...offer(),tier:"EXCLUDED"};
 const row={...offer(),gallery:["broken","3","4","5"]};
 await service.annotate({candidates:[excluded,row]},target);
 assert.equal(calls.length,4);
 assert.equal(excluded.photoReview,undefined);
 assert.equal(row.photoReview.read,3);
 assert.match(row.photoReview.notes[1],/^Photo 3/);
});
test("uncertain evidence keeps text results and conflicts move likely copies into review",async()=>{
 const sample=async read=>{
  const s=await photoPreview(licensed,true,read,async()=>"fixture");
  const row={...offer(),tier:"LIKELY_MATCH"};
  await s.annotate({candidate:row},target);
  return row;
 };
 assert.equal((await sample(async()=>{throw Error();})).tier,"LIKELY_MATCH");
 const disputed=await sample(async()=>[{...frame,marks:["PLATINUM"]}]);
 assert.equal(disputed.tier,"NEEDS_REVIEW");
 assert.equal(disputed.photoReview.conflict,true);
});
test("image requests refuse other hosts, redirects, non-images and oversize bodies",async()=>{
 for(const url of ["http://i.ebayimg.com/a","https://i.ebayimg.com.bad.test/a","https://user@i.ebayimg.com/","https://localhost/"]){
  let called=false;
  await assert.rejects(authorizedPixels(url,async()=>{called=true;}));
  assert.equal(called,false);
 }
 const safe="https://i.ebayimg.com/a";
 await assert.rejects(authorizedPixels(safe,async()=>new Response("x")));
 await assert.rejects(authorizedPixels(safe,async()=>new Response(new Uint8Array(4194305),{headers:{"content-type":"image/jpeg"}})));
 assert.equal(await authorizedPixels(safe,async(u,opts)=>{
  assert.equal(opts.redirect,"error");assert.equal(opts.credentials,"omit");
  return new Response("abc",{headers:{"content-type":"image/jpeg"}});
 }),"YWJj");
});
