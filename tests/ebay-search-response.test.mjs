import test from "node:test";
import assert from "node:assert/strict";
import {handleEbaySearch,parseEbaySearchTarget,EBAY_SEARCH_PATH,EBAY_DETAIL_PATH} from "../backend/ebay-search-response.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const game={id:"ps1:ff7",title:"Final Fantasy VII",platform:"PS1",coverage:"PALSCOUT_DEEP",aliases:[]};
const identityResolver=createCatalogueIdentityResolver([game]);
const params=new URLSearchParams({catalogueId:game.id,game:game.title,platform:game.platform,releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:"false",excludeBundles:"true",excludePromo:"true"});
const url="https://preview.invalid"+EBAY_SEARCH_PATH+"?"+params;
const request=()=>new Request(url);
test("disabled search and invalid targets never use provider budget or credentials",async()=>{
 let calls=0;const options={identityResolver,client:{search:async()=>{calls++;}},reserve:async()=>{calls++;return true;}};
 assert.equal((await handleEbaySearch(request(),options)).status,503);
 for(const suffix of ["&platform=PS2","&bogus=1","&maxDeliveredGbp=NaN","&catalogueId=other"]){
  assert.equal((await handleEbaySearch(new Request(url+suffix),{...options,enabled:true})).status,400);
 }
 assert.equal(calls,0);
});
test("valid preview search returns an allowlisted result and never persists a listing",async()=>{
 let calls=0;
 const client={search:async()=>{calls++;return {total:1,rows:[{source:"ebay",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",canonicalUrl:"https://www.ebay.co.uk/itm/123456789012",itemPrice:25,currency:"GBP",postageEstimate:3,seller:"PRIVATE",description:"PRIVATE"}]};}};
 const response=await handleEbaySearch(request(),{enabled:true,identityResolver,client,reserve:()=>true});
 assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
 const data=await response.json();assert.equal(data.candidates.length,1);assert.equal(data.candidates[0].tier,"LIKELY_MATCH");
 assert.equal(data.candidates[0].itemPrice,25);assert.equal(data.candidates[0].postageEstimate,3);
 assert.ok(!JSON.stringify(data).includes("PRIVATE"));
 assert.equal(calls,1);
});
test("budget exhaustion and provider errors are safe failures",async()=>{
 const client={search:async()=>{throw Error("PRIVATE_TOKEN");}};
 assert.equal((await handleEbaySearch(request(),{enabled:true,identityResolver,client,reserve:()=>false})).status,429);
 const r=await handleEbaySearch(request(),{enabled:true,identityResolver,client,reserve:()=>true});
 assert.equal(r.status,503);assert.ok(!(await r.text()).includes("PRIVATE_TOKEN"));
 assert.equal(parseEbaySearchTarget(new URL(url+"&maxDeliveredGbp=0")),null);
});

test("fresh detail checks catalogue identity and request budget; never repeats search",async()=>{
 const id="v1|123456789012|0";
 const detailUrl="https://preview.invalid"+EBAY_DETAIL_PATH+"?"+params+"&itemId="+encodeURIComponent(id);
 let calls=0,limits=0;
 const options={enabled:true,identityResolver,reserve:()=>{limits++;return true;},client:{
  search:async()=>{throw Error("Unexpected search");},
  getItem:async(itemId)=>{calls++;assert.equal(itemId,id);return {externalId:id,source:"ebay",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:24,description:"Seller supplied description",images:["https://i.ebayimg.com/images/test.jpg"],seller:"PRIVATE_PROFILE"};}
 }};
 const response=await handleEbaySearch(new Request(detailUrl),options);
 assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
 const data=await response.json();assert.equal(data.candidate.itemId,id);assert.equal(data.candidate.description,"Seller supplied description");assert.equal(data.candidate.gallery.length,1);assert.ok(!JSON.stringify(data).includes("PRIVATE_PROFILE"));
 assert.equal((await handleEbaySearch(new Request(detailUrl+"&itemId=bad"),options)).status,400);
 assert.equal((await handleEbaySearch(new Request(detailUrl),{...options,reserve:()=>false})).status,429);
 assert.equal(calls,1);assert.equal(limits,1);
 assert.equal((await handleEbaySearch(new Request(detailUrl),{...options,client:{getItem:async()=>null}})).status,404);
});

test("preview pagination spends one request per page and stops after five pages",async()=>{
 const offsets=[];let budget=0;
 const options={enabled:true,identityResolver,limit:20,reserve:()=>{budget++;return true;},client:{search:async(t,{offset})=>{offsets.push(offset);return {total:9999,hasMore:true,rows:[]};}}};
 for(const invalid of ["1","100","-20","20&offset=40"]){
  assert.equal((await handleEbaySearch(new Request(url+"&offset="+invalid),options)).status,400);
 }
 assert.equal(budget,0);
 const second=await (await handleEbaySearch(new Request(url+"&offset=20"),options)).json();
 assert.equal(second.nextOffset,40);assert.equal(second.total,undefined);
 const last=await (await handleEbaySearch(new Request(url+"&offset=80"),options)).json();
 assert.equal(last.nextOffset,null);assert.deepEqual(offsets,[20,80]);assert.equal(budget,2);
});

test("expanded discovery only on private opt-in, dedupes and reserves each outbound call",async()=>{
 const queries=[],reserves=[];
 const r=createCatalogueIdentityResolver([{...game,aliases:["FF7"]}]);
 const row=(n,title)=>({source:"ebay",externalId:"v1|"+String(123456789010+n)+"|0",title});
 const original=row(1,"Final Fantasy VII PS1 PAL UK black label CIB");
 const extra=row(2,"Final Fantasy 7 PS1 PAL UK black label CIB");
 const options={enabled:true,allowExpanded:true,identityResolver:r,reserve:()=>{reserves.push(1);return true;},client:{search:async(t,o)=>{
  queries.push(o.queryVariant??null);
  return {rows:o.queryVariant?[original,extra]:[original],hasMore:true};
 }}};
 for(const suffix of ["&discovery=expanded&offset=0","&discovery=expanded&discovery=expanded","&discovery=expanded&queryVariant=arbitrary","&discovery=other"]){
  assert.equal((await handleEbaySearch(new Request(url+suffix),options)).status,400);
 }
 assert.equal((await handleEbaySearch(new Request(url+"&discovery=expanded"),{...options,allowExpanded:false})).status,400);
 assert.equal(queries.length,0);assert.equal(reserves.length,0);
 const result=await (await handleEbaySearch(new Request(url+"&discovery=expanded"),options)).json();
 assert.equal(queries.length,4);assert.equal(reserves.length,4);
 assert.deepEqual(queries,[null,"Final Fantasy 7 PS1","FF7 PS1","Final Fantasy VII PlayStation"]);
 assert.equal(result.candidates.length,2);assert.equal(result.nextOffset,20);
 assert.deepEqual({...result.discovery,quality:undefined},{planned:4,attempted:4,completed:4,firstQueryUnique:1,additionalUnique:1,duplicates:5,pagesWithMore:4,partial:false,stopReason:null,quality:undefined});
 assert.ok(result.candidates.every(x=>x.tier==="LIKELY_MATCH"));
});
test("expanded results disclose partial budget and provider failures, no retry or unreserved call",async()=>{
 let n=0,attempts=0;
 const row={source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL UK black label CIB"};
 const options={enabled:true,allowExpanded:true,identityResolver,reserve:()=>++n===1,client:{search:async()=>{attempts++;return {rows:[row],hasMore:true};}}};
 const req=()=>new Request(url+"&discovery=expanded");
 const partial=await (await handleEbaySearch(req(),options)).json();
 assert.equal(partial.nextOffset,null);assert.equal(partial.discovery.partial,true);assert.equal(partial.discovery.stopReason,"BUDGET");assert.equal(partial.candidates.length,1);assert.equal(attempts,1);
 assert.equal((await handleEbaySearch(req(),{...options,reserve:()=>false})).status,429);assert.equal(attempts,1);
 let calls=0;
 const failure=await (await handleEbaySearch(req(),{...options,reserve:()=>true,client:{search:async()=>{if(++calls>1)throw Error("SECRET");return {rows:[row]};}}})).json();
 assert.equal(failure.discovery.stopReason,"PROVIDER");assert.equal(failure.discovery.attempted,2);assert.equal(calls,2);assert.ok(!JSON.stringify(failure).includes("SECRET"));
});

test("expanded search retrieves at most two promising detail rows and measures unresolved attributes",async()=>{
 const r=createCatalogueIdentityResolver([game,{id:"ps1:ff8",title:"Final Fantasy VIII",platform:"PS1",aliases:[],coverage:"PALSCOUT_DEEP"}]);
 const row=(n,title)=>({source:"ebay",externalId:"v1|"+String(123456789010+n)+"|0",title});
 const a=row(1,"Final Fantasy VII PS1 PAL black label CIB");
 const b=row(2,"Final Fantasy VII PS1 PAL black label CIB");
 const c=row(3,"Final Fantasy VII PS1 PAL black label CIB");
 const wrong=row(4,"Final Fantasy VIII PS1 PAL black label CIB");
 let reserves=0,searches=0;const details=[];
 const req=new Request(url.replace("englishRequired=false","englishRequired=true")+"&discovery=expanded");
 const options={enabled:true,allowExpanded:true,identityResolver:r,reserve:()=>{reserves++;return true;},client:{
  search:async()=>{searches++;return {rows:[a,b,c,wrong]};},
  getItem:async(id)=>{details.push(id);return id===a.externalId?{...a,sellerDescriptionEvidence:"English packaging and manual included."}:{...b,sellerDescriptionEvidence:"German manual."};}
 }};
 const res=await handleEbaySearch(req,options);assert.equal(res.status,200);
 const data=await res.json();const q=data.discovery.quality;
 assert.equal(reserves,searches+2);assert.equal(details.length,2);
 assert.equal(new Set(details).size,2);
 assert.equal(q.before.likely,0);assert.equal(q.before.blockers.language,3);
 assert.equal(q.after.likely,1);assert.equal(q.after.review,1);assert.equal(q.after.blockers.language,1);
 assert.equal(q.details.upgraded,1);assert.equal(q.details.retrieved,2);
 assert.equal(data.candidates.find(x=>x.itemId===b.externalId).tier,"EXCLUDED");
 assert.ok(!JSON.stringify(data).includes("sellerDescriptionEvidence"));
});

test("server-injected reference index is advisory and isolated to private baseline, expanded and detail modes",async()=>{
 const {createReleaseReferenceIndex}=await import("../backend/release-reference-index.js");
 const source={id:"test-source",kind:"AUTHORIZED_DATABASE",rights:"APPROVED_FOR_REFERENCE_FACTS",citation:"Synthetic fixture only",reviewedBy:"Fixture",reviewedAt:"2026-12-11"};
 const barcode="0000000000017";
 const index=createReleaseReferenceIndex({schemaVersion:1,sources:[source],variants:[{id:"test-variant",catalogueId:game.id,title:game.title,platform:game.platform,edition:"Original",market:"PAL",identifiers:[{kind:"GTIN",scope:"PACKAGING",value:barcode,sourceIds:[source.id]}],attributes:{}}]},{resolveGame:t=>identityResolver.resolveTarget(t)});
 const listing={source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL UK black label CIB",itemSpecifics:{ean:[barcode]}};
 const options={enabled:true,allowExpanded:true,identityResolver,releaseReferenceIndex:index,reserve:()=>true,client:{search:async()=>({rows:[listing]}),getItem:async()=>listing}};
 for(const address of [url,url+"&discovery=expanded","https://preview.invalid"+EBAY_DETAIL_PATH+"?"+params+"&itemId="+encodeURIComponent(listing.externalId)]){
  const response=await handleEbaySearch(new Request(address),options);
  assert.equal(response.status,200);
  const data=await response.json(),candidate=data.candidate||data.candidates[0];
  assert.equal(candidate.releaseReference.status,"PACKAGING_REFERENCE");
  assert.equal(candidate.releaseReference.copyVerified,false);
  assert.equal(candidate.releaseReference.basis,"REFERENCE_ONLY");
  assert.ok(!JSON.stringify(candidate.releaseReference).includes(barcode));
  assert.equal(candidate.releaseReference.attributes,undefined);
 }
 const legacy=await (await handleEbaySearch(request(),{...options,allowExpanded:false})).json();
 assert.equal(legacy.candidates[0].releaseReference,undefined);
 const unavailable=await (await handleEbaySearch(request(),{...options,releaseReferenceIndex:undefined})).json();
 assert.equal(unavailable.candidates[0].releaseReference,undefined);
});

test("owner coverage can inspect 50 rows per query with four reserved detail checks, deduplication and no result truncation",async()=>{
 const rows=Array.from({length:50},(_,i)=>({source:"ebay",externalId:"v1|"+String(123456789100+i)+"|0",title:"Final Fantasy VII PS1 PAL black label CIB"}));
 const additional=Array.from({length:50},(_,i)=>({...rows[i],externalId:"v1|"+String(123456789200+i)+"|0"}));
 let reserved=0,searches=0;const checked=[];
 const req=new Request(url.replace("englishRequired=false","englishRequired=true")+"&discovery=expanded");
 const options={enabled:true,allowExpanded:true,limit:50,detailLimit:4,identityResolver,reserve:()=>{reserved++;return true;},client:{
  search:async(t,o)=>{assert.equal(o.limit,50);searches++;return {rows:searches===1?rows:additional,hasMore:true};},
  getItem:async(id)=>{checked.push(id);return {...[...rows,...additional].find(r=>r.externalId===id),sellerDescriptionEvidence:"English packaging and manual included."};}
 }};
 const response=await handleEbaySearch(req,options);
 assert.equal(response.status,200);
 const data=await response.json();
 assert.equal(data.candidates.length,100);
 assert.equal(data.discovery.firstQueryUnique,50);
 assert.equal(data.discovery.additionalUnique,50);
 assert.equal(checked.length,4);assert.equal(new Set(checked).size,4);
 assert.equal(reserved,searches+4);assert.ok(reserved<=8);
 assert.equal(data.discovery.quality.details.upgraded,4);
});

test("detail replacement rechecks only fresh snapshots and preserves complete evaluation order",async()=>{
 const {expandedPrivateDiscovery}=await import("../backend/ebay-expanded-discovery.js");
 const {searchEbayCandidates}=await import("../backend/ebay-browse-provider.js");
 const target={...parseEbaySearchTarget(new URL(url)),englishRequired:true};
 const rows=Array.from({length:10},(_,i)=>({source:"ebay",externalId:"v1|"+String(123456789100+i)+"|0",title:"Final Fantasy VII PS1 PAL black label CIB",itemPrice:13+i}));
 const keyed=new Map(rows.map(r=>[r.externalId,r]));
 let classified=0,details=0;
 const resolver={...identityResolver,resolveTitle(title,platform,opts){
  if(opts?.privateEvidence)classified++;
  return identityResolver.resolveTitle(title,platform,opts);
 }};
 const client={search:async()=>({rows}),getItem:async id=>{
  details++;
  if(details===2){keyed.delete(id);return null;}
  const fresh={...keyed.get(id),sellerDescriptionEvidence:details===3?"Disc 2 is missing.":"English packaging and manual included."};
  keyed.set(id,fresh);return fresh;
 }};
 const actual=await expandedPrivateDiscovery(target,{client,identityResolver:resolver,reserve:()=>true,detailLimit:4});
 assert.equal(details,4);
 assert.equal(classified,13);
 assert.equal(actual.discovery.quality.details.removedUnavailable,1);
 assert.equal(actual.discovery.quality.before.review,10);
 assert.equal(actual.discovery.quality.after.excluded,1);
 const full=await searchEbayCandidates(target,{identityResolver,privateEvidence:true,client:{search:async()=>({rows:[...keyed.values()]})}});
 assert.deepEqual(actual.rows,full.rows);
});

test("private query comparison credits only exclusive results after automatic inspection",async()=>{
 const row=(i,suffix)=>({source:"ebay",externalId:"v1|"+String(123456789010+i)+"|0",title:"Final Fantasy VII PS1 PAL UK "+suffix});
 const shared=row(1,"Black label CIB"),first=row(2,"Black label CIB");
 const upgraded=row(3,"Black label"),gone=row(4,"Black label");
 const wrong=row(5,"Black label disc only"),review=row(6,"Black label");
 const pages=[[shared,first,first],[shared,upgraded,gone],[wrong,shared,review],[]];
 const resolver=createCatalogueIdentityResolver([{...game,aliases:["FF7"]}]);
 const run=async(budget)=>{
  let searches=0,checks=0,reserved=0;
  const client={search:async()=>({rows:pages[searches++]}),getItem:async id=>{
   checks++;
   if(id===upgraded.externalId)return {...upgraded,title:upgraded.title+" CIB"};
   if(id===gone.externalId)return null;
   return review;
  }};
  const response=await handleEbaySearch(new Request(url+"&discovery=expanded"),{
   enabled:true,allowExpanded:true,identityResolver:resolver,client,detailLimit:4,reserve:()=>++reserved<=budget
  });
  const {discovery}=await response.json();
  assert.equal(searches+checks,Math.min(reserved,budget));
  assert.ok(!JSON.stringify(discovery.quality.queries).includes("v1|"));
  return discovery;
 };
 const full=await run(8);
 assert.equal(full.quality.details.upgraded,1);
 assert.equal(full.quality.details.removedUnavailable,1);
 assert.deepEqual(full.quality.queries,[
  {returned:2,onlyHere:{likely:1,review:0,excluded:0}},
  {returned:3,onlyHere:{likely:1,review:0,excluded:0}},
  {returned:3,onlyHere:{likely:0,review:1,excluded:1}},
  {returned:0,onlyHere:{likely:0,review:0,excluded:0}}
 ]);
 const partial=await run(2);
 assert.deepEqual(partial.quality.queries,[{returned:2,onlyHere:null},{returned:3,onlyHere:null}]);
 assert.equal(partial.partial,true);
});

test("automatic checks break evidence ties by GBP item price and reuse only successful visible details",async()=>{
 const make=(i,itemPrice,tail="PAL black label CIB")=>({source:"ebay",externalId:"v1|"+(123456789000+i)+"|0",title:"Final Fantasy VII PS1 "+tail,itemPrice,currency:"GBP",autoInspected:true,description:"SUMMARY_PRIVATE",images:["SUMMARY_IMAGE"]});
 const rows=[make(1,null),make(2,65),make(3,20),make(4,10),make(5,1,"black label CIB"),make(6,20)];
 const checked=[];let calls=0,reserves=0;
 const client={search:async()=>{calls++;return {rows};},getItem:async id=>{
  checked.push(id);
  const item=rows.find(r=>r.externalId===id);
  if(item===rows[5])throw Error("provider unavailable");
  return {...item,sellerDescriptionEvidence:item===rows[3]?"No manual.":"English packaging.",description:"Short description",images:Array(14).fill("https://i.ebayimg.com/images/example.jpg"),seller:"PRIVATE_SELLER"};
 }};
 const req=new Request(url.replace("englishRequired=false","englishRequired=true")+"&discovery=expanded");
 const response=await handleEbaySearch(req,{enabled:true,allowExpanded:true,identityResolver,client,detailLimit:4,reserve:()=>{reserves++;return true;}});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.deepEqual(checked,[rows[3],rows[2],rows[5]].map(r=>r.externalId));
 assert.equal(reserves,calls+3);
 assert.equal(data.discovery.quality.details.stopReason,"PROVIDER");
 assert.equal(data.candidates.find(c=>c.itemId===rows[3].externalId).tier,"EXCLUDED");
 const visible=data.candidates.filter(c=>c.autoInspected);
 assert.deepEqual(visible.map(c=>c.itemId),[rows[2].externalId]);
 assert.equal(visible[0].gallery.length,12);
 assert.equal(visible[0].description,"Short description");
 assert.ok(data.candidates.filter(c=>!c.autoInspected).every(c=>!("gallery" in c)&&!("description" in c)));
 assert.doesNotMatch(JSON.stringify(data),/SUMMARY_PRIVATE|SUMMARY_IMAGE|PRIVATE_SELLER|sellerDescriptionEvidence|inspectedIds/);
});

test("expanded continuation requires another original-query page, never an alias alone",async()=>{
 for(const originalMore of [true,false]){
  const calls=[];
  const options={enabled:true,allowExpanded:true,identityResolver,limit:50,reserve:()=>true,
   client:{search:async(t,o)=>{
    calls.push(o);
    return {rows:[],hasMore:o.queryVariant?!originalMore:originalMore};
   }}};
  const expanded=await (await handleEbaySearch(new Request(url+"&discovery=expanded"),options)).json();
  assert.ok(expanded.discovery.pagesWithMore>0);
  assert.equal(expanded.nextOffset,originalMore?50:null);
  assert.ok(calls.every(o=>o.offset===0));
  if(originalMore){
   const count=calls.length;
   const page=await handleEbaySearch(new Request(url+"&offset="+expanded.nextOffset),options);
   assert.equal(page.status,200);
   assert.equal(calls.length,count+1);
   assert.equal(calls.at(-1).offset,50);
   assert.equal(calls.at(-1).queryVariant,undefined);
  }
 }
});

test("expansion withholds unavailable details and stops continuation on provider failure",async()=>{
 const item={source:"ebay",externalId:"v1|123456789016|0",title:"Final Fantasy VII PS1 PAL black label CIB"};
 for(const failed of [true,false]){
  const options={enabled:true,allowExpanded:true,identityResolver,limit:50,reserve:()=>true,
   client:{search:async()=>({rows:[item],hasMore:true}),getItem:async()=>{
    if(failed)throw Error("provider failure");
    return null;
   }}};
  const req=new Request(url.replace("englishRequired=false","englishRequired=true")+"&discovery=expanded");
  const result=await (await handleEbaySearch(req,options)).json();
  assert.equal(result.discovery.quality.details.attempted,1);
  if(failed){
   assert.equal(result.nextOffset,null);
   assert.equal(result.unavailableIds,undefined);
  }else{
   assert.equal(result.nextOffset,50);
   assert.deepEqual(result.unavailableIds,[item.externalId]);
   assert.deepEqual(result.candidates,[]);
  }
 }
});

test("expanded search finds subtitle-free listings but rejects a different named game",async()=>{
 const {expandedPrivateDiscovery}=await import("../backend/ebay-expanded-discovery.js");
 const g={id:"ps2:race",platform:"PS2",title:"Night Circuit 2: Final Lap",aliases:["NC2","Night Circuit 2"]};
 const rival={...g,id:"ps2:rival",title:"Night Circuit 2: Rival",aliases:[]};
 const resolver=createCatalogueIdentityResolver([g,rival]);
 const target={...parseEbaySearchTarget(new URL(url)),game:g.title,platform:g.platform,catalogueId:g.id};
 const titles=["Night Circuit 2 PS2 PAL UK black label CIB","Night Circuit 2 Rival PS2 PAL UK black label CIB","Night Circuit 2 PS2"];
 let calls=0;
 const client={search:async(_target,{queryVariant})=>{
  const terms=(queryVariant??"Night Circuit 2 Final Lap PS2").split(" ");
  return {rows:titles.map((title,i)=>({title,source:"ebay",externalId:"v1|12345678901"+i+"|0"})).filter(r=>terms.every(t=>r.title.split(" ").includes(t)))};
 }};
 const result=await expandedPrivateDiscovery(target,{identityResolver:resolver,client,reserve:()=>{calls++;return true;},detailLimit:0});
 assert.equal(calls,4);
 assert.equal(result.discovery.firstQueryUnique,0);
 assert.equal(result.discovery.additionalUnique,3);
 const tiers=titles.map(title=>result.rows.find(r=>r.title===title)?.presentation.tier);
 assert.deepEqual(tiers,["LIKELY_MATCH","EXCLUDED","NEEDS_REVIEW"]);
});

test("private search exposes only server-assessed edition-only reviews",async()=>{
 const rows=["UK PAL CIB","UK PAL","UK PAL CIB Platinum"].map(suffix=>({
  source:"ebay",title:"Final Fantasy VII PS1 "+suffix,editionOnlyReview:true
 }));
 const req=new Request(url.replace("editionPreference=original","editionPreference=budget-ok"));
 const response=await handleEbaySearch(req,{enabled:true,allowExpanded:true,identityResolver,client:{search:async()=>({total:3,rows})},reserve:()=>true});
 const {candidates}=await response.json();
 assert.equal(candidates.length,3);
 assert.deepEqual(candidates.filter(c=>c.editionOnlyReview).map(c=>[c.tier,c.title]),[["NEEDS_REVIEW",rows[0].title]]);
});

test("changing edition on the private first page matches a fresh search with all other requirements intact",async()=>{
 const targetGame={id:"dreamcast:shenmue",title:"Shenmue",platform:"Dreamcast",coverage:"PALSCOUT_DEEP",aliases:[]};
 const resolver=createCatalogueIdentityResolver([targetGame]);
 const rows=["UK PAL CIB","PAL complete with case and manual","UK PAL","UK PAL no manual",
  "UK PAL original release complete","NTSC-J complete","PAL CIB reproduction","UK PAL CIB demo",
  "UK PAL CIB original release platinum","UK PAL CIB bundle of 3 games","PAL CIB not original",
  "PAL CIB standard edition"].map((suffix,i)=>({externalId:"v1|"+(123456789000+i)+"|0",source:"ebay",title:"Shenmue Dreamcast "+suffix}));
 let calls=0,reserved=0;
 async function run(editionPreference,owner=true){
  const query=new URLSearchParams({...Object.fromEntries(params),catalogueId:targetGame.id,game:targetGame.title,
   platform:targetGame.platform,releasePreference:"pal-compatible",editionPreference});
  const res=await handleEbaySearch(new Request("https://preview.invalid"+EBAY_SEARCH_PATH+"?"+query),{
   enabled:true,allowExpanded:owner,identityResolver:resolver,
   client:{search:async()=>{calls++;return {total:rows.length,rows};}},reserve:()=>{reserved++;return true;}
  });
  assert.equal(res.status,200);
  return (await res.json()).candidates.sort((a,b)=>a.itemId.localeCompare(b.itemId));
 }
 const strict=await run("budget-ok");
 assert.equal(calls,1);assert.equal(reserved,1);
 const broad=await run("any");
 assert.equal(strict.filter(c=>c.tier==="LIKELY_MATCH").length,1);
 assert.deepEqual(broad.flatMap((r,i)=>r.tier==="LIKELY_MATCH"?[i]:[]),[0,1,4,11]);
 assert.deepEqual(broad.flatMap((r,i)=>r.contentsOnlyReview?[i]:[]),[2]);
 assert.ok(!broad[2].photoGap);
 for(const [i,{tier,rank,evidence,cautions,contentsOnlyReview}] of broad.entries()){
  assert.deepEqual(strict[i].anyEdition,{tier,rank,evidence,cautions,...(contentsOnlyReview?{contentsOnlyReview}:{} )});
 }
 for(const i of [3,5,7,9])assert.equal(broad[i].tier,"EXCLUDED");
 for(const i of [2,6,8,10])assert.equal(broad[i].tier,"NEEDS_REVIEW");
 assert.ok(broad.every(r=>!r.anyEdition));
 for(const [i,{tier,rank,evidence,cautions,editionOnlyReview}] of strict.entries()){
  assert.deepEqual(broad[i].strictEdition,{tier,rank,evidence,cautions,...(editionOnlyReview?{editionOnlyReview}:{} )});
 }
 assert.ok((await run("original",false)).every(r=>!r.anyEdition));
});

test("expansion preserves the larger first page and continues without skipping or repeating a page",async()=>{
 const limits=[];
 const options={enabled:true,allowExpanded:true,limit:100,identityResolver,reserve:()=>true,client:{
  search:async(t,{limit,offset})=>{
   limits.push([limit,offset]);
   return {rows:[],hasMore:true};
  }
 }};
 const first=await (await handleEbaySearch(new Request(url+"&discovery=expanded"),options)).json();
 assert.equal(first.nextOffset,100);
 assert.deepEqual(limits.shift(),[100,0]);
 assert.ok(limits.length>0&&limits.every(([limit,offset])=>limit===50&&offset===0));
 const second=await (await handleEbaySearch(new Request(url+"&offset="+first.nextOffset),options)).json();
 assert.deepEqual(limits.at(-1),[100,100]);
 assert.equal(second.nextOffset,200);
});
