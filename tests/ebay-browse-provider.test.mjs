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
