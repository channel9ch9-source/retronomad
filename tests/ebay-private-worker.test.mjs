import test from "node:test";
import assert from "node:assert/strict";
import {handlePrivateEbaySearch,loadPrivateCatalogue,PRIVATE_EBAY_SEARCH_PATH} from "../backend/ebay-private-worker.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const origin="https://grailraven.com",index=[{id:"ps1:test",title:"Example Game",platform:"PS1",coverage:"BASE_ONLY"}];
const body={catalogueId:"ps1:test",game:"Example Game",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"any",completeness:"any",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const env={EBAY_PRIVATE_SEARCH_ENABLED:"true",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",PUBLIC_BRAND_DOMAIN:"grailraven.com",DB:{},EBAY_PRODUCTION_CLIENT_ID:"fixture",EBAY_PRODUCTION_CLIENT_SECRET:"fixture"};
function request({patch={},payload=body,url=origin+PRIVATE_EBAY_SEARCH_PATH,method="POST"}={}){
 return new Request(url,{method,headers:{origin,"content-type":"application/json","x-grailraven-preview":"1","sec-fetch-site":"same-origin",...patch},...(method==="POST"?{body:typeof payload==="string"?payload:JSON.stringify(payload)}:{})});
}
function fixture(){
 const calls={sessions:0,catalogue:0,reserve:0,search:0};
 const options={loadSession:async()=>{calls.sessions++;return {emailNorm:"owner@example.com"};},loadCatalogue:async()=>{calls.catalogue++;return createCatalogueIdentityResolver(index);},clientFactory:()=>({search:async()=>{calls.search++;return {rows:[],total:0};}}),budgetFactory:()=>({reserve:async()=>{calls.reserve++;return true;}})};
 return {calls,options};
}
test("disabled or cross-origin private route cannot authenticate or call upstream",async()=>{
 const f=fixture();
 assert.equal((await handlePrivateEbaySearch(request(),{...env,EBAY_PRIVATE_SEARCH_ENABLED:"false"},f.options)).status,404);
 for(const req of [request({patch:{origin:"https://other.invalid"}}),request({patch:{"sec-fetch-site":"cross-site"}}),request({patch:{"x-grailraven-preview":""}}),request({method:"GET"}),request({url:"https://other.invalid"+PRIVATE_EBAY_SEARCH_PATH}),request({url:origin+PRIVATE_EBAY_SEARCH_PATH+"?game=x"})]){
  assert.equal((await handlePrivateEbaySearch(req,env,f.options)).status,404);
 }
 assert.deepEqual(f.calls,{sessions:0,catalogue:0,reserve:0,search:0});
});
test("missing owner session or mismatched account cannot reach catalogue or provider",async()=>{
 const f=fixture();
 for(const session of [null,{emailNorm:"other@example.com"}]){
  assert.equal((await handlePrivateEbaySearch(request(),env,{...f.options,loadSession:async()=>session})).status,404);
 }
 assert.equal(f.calls.catalogue,0);assert.equal(f.calls.search,0);
});
test("valid request uses quota and no-store; invalid target or oversized body cannot call upstream",async()=>{
 const f=fixture();
 const good=await handlePrivateEbaySearch(request(),env,f.options);
 assert.equal(good.status,200);assert.equal(good.headers.get("cache-control"),"private, no-store");assert.deepEqual((await good.json()).candidates,[]);
 assert.equal(f.calls.reserve,1);assert.equal(f.calls.search,1);
 assert.equal((await handlePrivateEbaySearch(request({payload:{...body,game:"Wrong game"}}),env,f.options)).status,400);
 assert.equal((await handlePrivateEbaySearch(request({payload:"x".repeat(9000)}),env,f.options)).status,400);
 assert.equal(f.calls.search,1);
 const blocked=await handlePrivateEbaySearch(request(),env,{...f.options,budgetFactory:()=>({reserve:async()=>false})});
 assert.equal(blocked.status,429);assert.equal(f.calls.search,1);
});
test("static catalogue parser accepts only the generated JSON assignment and rejects executable trailing code",async()=>{
 const source="// Generated from catalogue/base-catalogue.json.\nwindow.BASE_CATALOGUE_INDEX="+JSON.stringify(index)+";\n";
 const load=s=>loadPrivateCatalogue({ASSETS:{fetch:async req=>{assert.equal(req.url,origin+"/catalogue-index.js");return new Response(s);}}},origin);
 assert.equal((await load(source)).size,1);
 await assert.rejects(load(source+"alert(1);"));
});
