import test from "node:test";
import assert from "node:assert/strict";
import {createEbayBrowseClient,normalizeEbayItem,searchEbayCandidates} from "../backend/ebay-browse-provider.js";

const ID="v1|123456789012|0";
const fixture=()=>({itemId:ID,title:"Final Fantasy VII PS1 PAL SCES-00867 CIB",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012?tracking=example",price:{value:"25.50",currency:"GBP"},buyingOptions:["FIXED_PRICE"],shippingOptions:[{shippingCostType:"FIXED",shippingCost:{value:"0.00",currency:"GBP"}}],image:{imageUrl:"https://i.ebayimg.com/images/g/example/s-l500.jpg"},seller:{username:"synthetic-private-name"},itemLocation:{country:"GB"},localizedAspects:[{name:"Region Code",value:"PAL"},{name:"Seller",value:"synthetic-private-name"}]});
const target={game:"Final Fantasy VII",platform:"PS1",releasePreference:"uk-preferred"};
function mock(){
 const calls=[];
 const client=createEbayBrowseClient({clientId:"fixture-id",clientSecret:"fixture-secret",fetcher:async(url,init)=>{
   calls.push({url,init});
   if(url.endsWith("/oauth2/token"))return Response.json({access_token:"fixture-token",expires_in:7200});
   if(url.includes("/item_summary/search?"))return Response.json({total:3,itemSummaries:[fixture(),fixture(),{...fixture(),itemWebUrl:"https://example.invalid/itm/123456789012"}]});
   if(url.includes("/item/"))return Response.json({...fixture(),shortDescription:"Manual and three discs claimed."});
   throw Error("unexpected endpoint");
 }});
 return {calls,client};
}
test("normalizes seller claims without retaining seller identity or confirming delivered price",()=>{
 const row=normalizeEbayItem(fixture());
 assert.equal(row.itemPrice,25.5);
 assert.equal(row.postageEstimate,0);
 assert.equal(row.deliveredGbp,null);
 assert.equal(row.total,null);
 assert.equal(row.postage,null);
 assert.equal(row.canonicalUrl,"https://www.ebay.co.uk/itm/123456789012");
 assert.equal(row.sourceRegion,undefined);
 assert.ok(!JSON.stringify(row).includes("synthetic-private-name"));
 assert.deepEqual(row.itemSpecifics["region code"],["PAL"]);
 assert.equal(normalizeEbayItem({...fixture(),price:{currency:"USD",value:"25"}}).itemPrice,null);
 assert.equal(normalizeEbayItem({...fixture(),buyingOptions:["AUCTION"]}).itemPrice,null);
 assert.equal(normalizeEbayItem({...fixture(),itemEndDate:"2000-01-01T00:00:00Z"}),null);
 assert.equal(normalizeEbayItem({...fixture(),itemWebUrl:"https://www.ebay.co.uk/itm/999999999999"}),null);
 assert.equal(normalizeEbayItem({...fixture(),itemWebUrl:"https://www.ebay.co.uk.evil.invalid/itm/123456789012"}),null);
 assert.equal(normalizeEbayItem({...fixture(),image:{imageUrl:"https://evil.invalid/photo.jpg"}}).imageUrl,"");
});
test("search uses fixed production URL, UK header, one OAuth token, deduplicated bounded results",async()=>{
 const {calls,client}=mock();
 const res=await client.search(target,{limit:5});
 assert.equal(res.total,3);
 assert.equal(res.rows.length,1);
 await client.getItem(ID);
 assert.equal(calls.length,3);
 const token=calls[0];
 assert.equal(token.url,"https://api.ebay.com/identity/v1/oauth2/token");
 assert.equal(token.init.body.get("grant_type"),"client_credentials");
 assert.equal(token.init.body.get("scope"),"https://api.ebay.com/oauth/api_scope");
 const search=new URL(calls[1].url);
 assert.equal(search.origin,"https://api.ebay.com");
 assert.equal(search.searchParams.get("q"),"Final Fantasy VII PS1");
 assert.equal(search.searchParams.get("category_ids"),"139973");
 assert.equal(search.searchParams.get("limit"),"5");
 assert.equal(calls[1].init.headers["X-EBAY-C-MARKETPLACE-ID"],"EBAY_GB");
 assert.equal(calls[1].init.headers.authorization,"Bearer fixture-token");
 assert.ok(calls.every(x=>x.init.redirect==="error"));
 assert.equal(calls[2].url,"https://api.ebay.com/buy/browse/v1/item/"+encodeURIComponent(ID));
});
test("existing classifier receives normalized details but no independently unverified match is promoted",async()=>{
 const {calls,client}=mock();
 const result=await searchEbayCandidates(target,{client,detailIds:[ID]});
 assert.equal(result.rows.length,1);
 assert.equal(result.rows[0].description,"Manual and three discs claimed.");
 assert.notEqual(result.rows[0].match.state,"MATCH");
 assert.equal(result.rows[0].classification.physicalCopyEvidence,"SELLER_CLAIMS_UNVERIFIED");
 assert.equal(calls.length,3);
});
test("invalid inputs and excess detail selection do not call the provider",async()=>{
 const {calls,client}=mock();
 await assert.rejects(client.search({game:"x",platform:"PC"}),{code:"invalid_target"});
 await assert.rejects(client.search(target,{limit:500}),{code:"invalid_limit"});
 await assert.rejects(client.getItem("https://example.invalid"),{code:"invalid_item_id"});
 await assert.rejects(searchEbayCandidates(target,{client,detailIds:[ID,ID,ID,ID]}),{code:"invalid_search_options"});
 assert.equal(calls.length,0);
});
test("upstream authorization failure exposes only fixed error code/status and clears cached token",async()=>{
 let calls=0;
 const client=createEbayBrowseClient({clientId:"id",clientSecret:"secret",fetcher:async url=>{
   calls++;
   if(url.endsWith("/oauth2/token"))return Response.json({access_token:"fixture-token",expires_in:7200});
   return new Response("private upstream body",{status:401});
 }});
 await assert.rejects(client.search(target),{code:"browse_http",status:401,message:"browse_http"});
 await assert.rejects(client.search(target),{code:"browse_http",status:401});
 assert.equal(calls,4);
});

test("live QA regression: Snake Eater is distinct from Subsistence",async()=>{
 const {classifyCandidate}=await import("../backend/search-engine.js");
 const t={game:"Metal Gear Solid 3: Snake Eater",platform:"PS2",releasePreference:"uk-preferred",editionPreference:"any"};
 const row=classifyCandidate(t,{title:"Metal Gear Solid 3 Snake Eater PS2 PAL with manual"});
 assert.equal(row.classification.game,t.game);
 assert.equal(row.match.state,"REVIEW");
 const sequel=classifyCandidate(t,{title:"Metal Gear Solid 3 Subsistence PS2 PAL"});
 assert.equal(sequel.classification.game,"Metal Gear Solid 3: Subsistence");
 assert.equal(sequel.match.state,"FILTERED");
 const conflict=classifyCandidate(t,{title:"Metal Gear Solid 3 Snake Eater PS2 PAL SLES-82009"});
 assert.equal(conflict.classification.titleGame,t.game);
 assert.equal(conflict.classification.game,"Metal Gear Solid 2: Substance");
 assert.ok(conflict.classification.conflicts.length);
 assert.equal(conflict.match.state,"REVIEW");
});
test("live QA regression: retail game with named bonus demo is not a demo or multi-game bundle",async()=>{
 const {classifyCandidate}=await import("../backend/search-engine.js");
 const t={...target,editionPreference:"budget-ok",excludeBundles:true,excludePromo:true};
 const row=classifyCandidate(t,{title:"Final Fantasy VII PS1 Platinum PAL + FFVIII demo"});
 assert.equal(row.classification.game,target.game);
 assert.equal(row.classification.edition,"Platinum");
 assert.equal(row.classification.isPromo,false);
 assert.equal(row.classification.isBundle,false);
 assert.equal(row.match.state,"REVIEW");
 const bundle=classifyCandidate(t,{title:"Final Fantasy VII and Final Fantasy VIII PS1 PAL bundle"});
 assert.equal(bundle.classification.isBundle,true);
 assert.equal(bundle.match.state,"FILTERED");
});
test("live QA regression: incomplete Shenmue set and sequel remain distinct",async()=>{
 const {classifyCandidate}=await import("../backend/search-engine.js");
 const t={game:"Shenmue",platform:"Dreamcast",releasePreference:"uk-preferred",editionPreference:"any",completeness:"any"};
 const row=classifyCandidate(t,{title:"Shenmue Dreamcast three discs only"});
 assert.equal(row.classification.game,"Shenmue");
 assert.equal(row.classification.completeness,"incomplete");
 assert.equal(row.classification.missingGameDisc,false);
 assert.equal(row.match.state,"REVIEW");
 const sequel=classifyCandidate(t,{title:"Shenmue II Dreamcast PAL"});
 assert.equal(sequel.match.state,"FILTERED");
});

test("page requests use bounded numeric offsets and never follow a provider next URL",async()=>{
 const requests=[];
 const client=createEbayBrowseClient({clientId:"fixture-id",clientSecret:"fixture-secret",fetcher:async(url,init)=>{
  requests.push(url);
  if(url.endsWith("/oauth2/token"))return Response.json({access_token:"fixture-token",expires_in:7200});
  return Response.json({total:100,itemSummaries:[fixture()],next:"https://example.invalid/untrusted"});
 }});
 await assert.rejects(client.search(target,{limit:20,offset:19}),{code:"invalid_offset"});
 await assert.rejects(client.search(target,{limit:20,offset:10000}),{code:"invalid_offset"});
 assert.equal(requests.length,0);
 const page=await client.search(target,{limit:20,offset:20});
 assert.equal(page.hasMore,true);
 assert.equal(new URL(requests[1]).searchParams.get("offset"),"20");
 assert.equal(new URL(requests[1]).hostname,"api.ebay.com");
 assert.equal(requests.length,2);
});

test("new listing sort is explicit and origin date is distinct from creation date",async()=>{
 const {calls,client}=mock();
 await client.search(target,{newlyListed:true});
 assert.equal(new URL(calls[1].url).searchParams.get("sort"),"newlyListed");
 await assert.rejects(client.search(target,{newlyListed:"true"}),{code:"invalid_sort"});
 assert.equal(normalizeEbayItem({...fixture(),itemOriginDate:"2026-12-07T19:20:00Z",itemCreationDate:"2026-12-07T20:00:00Z"}).itemOriginDate,"2026-12-07T19:20:00.000Z");
 assert.equal(normalizeEbayItem({...fixture(),itemCreationDate:"2026-12-07T20:00:00Z"}).itemOriginDate,undefined);
 assert.equal(normalizeEbayItem({...fixture(),itemOriginDate:"invalid"}).itemOriginDate,undefined);
});

test("full getItem seller description supplies bounded evidence without changing summary scope",async()=>{
 const {extractSellerDescriptionEvidence}=await import("../backend/ebay-description-evidence.js");
 const summary={...fixture(),title:"Final Fantasy VII PS1 PAL CIB",description:"<p>Manual in English.</p><p>Box and all game discs included.</p>"};
 const t={...target,releasePreference:"pal-compatible",editionPreference:"any",completeness:"loose-ok",englishRequired:true};
 const calls=[];
 const client=createEbayBrowseClient({clientId:"fixture-id",clientSecret:"fixture-secret",fetcher:async(url)=>{
  calls.push(url);
  if(url.endsWith("/oauth2/token"))return Response.json({access_token:"fixture-token",expires_in:7200});
  if(url.includes("/item_summary/search?"))return Response.json({total:1,itemSummaries:[summary]});
  return Response.json(summary);
 }});
 const first=await searchEbayCandidates(t,{client});
 assert.equal(first.rows[0].presentation.tier,"NEEDS_REVIEW");
 assert.equal(first.rows[0].sellerDescriptionEvidence,undefined);
 const detail=await client.getItem(ID);
 assert.equal(detail.sellerDescriptionEvidence,"Manual in English. Box and all game discs included.");
 assert.equal(detail.description,"");
 const evaluated=await searchEbayCandidates(t,{client:{search:async()=>({rows:[detail],total:1})}});
 assert.equal(evaluated.rows[0].presentation.tier,"LIKELY_MATCH");
 assert.equal(evaluated.rows[0].match.state,"REVIEW");
 assert.equal(calls.length,3);
 const conflicting=normalizeEbayItem({...summary,description:"<p>Manual in English. Missing disc 2.</p>"},{includeSellerDescription:true});
 const bad=await searchEbayCandidates(t,{client:{search:async()=>({rows:[conflicting],total:1})}});
 assert.equal(bad.rows[0].presentation.tier,"EXCLUDED");
 const differentLanguage=normalizeEbayItem({...summary,title:"Final Fantasy VII PS1 UK PAL CIB",description:"German manual."},{includeSellerDescription:true});
 const languageResult=await searchEbayCandidates(t,{client:{search:async()=>({rows:[differentLanguage],total:1})}});
 assert.notEqual(languageResult.rows[0].presentation.tier,"LIKELY_MATCH");
 for(const unsafe of ["<script>English manual</script>",'<div style="display:none">English manual</div>',"<iframe>English manual</iframe>","&lt;span&gt;English manual","x".repeat(16001),"x".repeat(6001)])assert.equal(extractSellerDescriptionEvidence(unsafe),"");
 assert.equal(extractSellerDescriptionEvidence("<p>English&nbsp;manual &amp; case</p>"),"English manual & case");
});

test("server-planned variant uses bounded plain keyword query without altering other endpoint parameters",async()=>{
 const {calls,client}=mock();
 await client.search(target,{queryVariant:"Final Fantasy 7 PlayStation"});
 const u=new URL(calls[1].url);
 assert.equal(u.searchParams.get("q"),"Final Fantasy 7 PlayStation");assert.equal(u.searchParams.get("category_ids"),"139973");
 for(const bad of ["", "x".repeat(101),"foo&category_ids=1","foo -bar","foo  bar"])await assert.rejects(client.search(target,{queryVariant:bad}),{code:"invalid_query_variant"});
 await assert.rejects(client.search(target,{queryVariant:"Final Fantasy 7 PS1",offset:20}),{code:"invalid_query_variant"});
 await assert.rejects(client.search(target,{queryVariant:"Final Fantasy 7 PS1",newlyListed:true}),{code:"invalid_query_variant"});
 assert.equal(calls.length,2);
});

test("seller fields preserve only bounded labelled blocks and keep prose qualifications together",async()=>{
 const {extractSellerDescriptionEvidence:extract}=await import("../backend/ebay-description-evidence.js");
 assert.equal(extract("<p><b>Edition:</b> First Print</p><p>Region: UK PAL</p>"),"Edition: First Print\nRegion: UK PAL");
 assert.equal(extract("Not<br>UK PAL"),"Not UK PAL");
 assert.equal(extract("Stock photo only<br>Edition: First Print<br>Region: UK PAL"),"Stock photo only Edition: First Print Region: UK PAL");
 assert.equal(extract("Edition: first print?<br>Region: UK PAL"),"Edition: first print? Region: UK PAL");
 assert.equal(extract("Region: UK PAL<br>Edition: First print<script>hidden</script>"),"");
});

test("general search keeps the previous size bound and does not opt into extra summary data",async()=>{
 const {client,calls}=mock();
 await assert.rejects(client.search(target,{limit:100}),{code:"invalid_limit"});
 await client.search(target,{limit:50});
 assert.equal(new URL(calls.at(-1).url).searchParams.has("fieldgroups"),false);
});
