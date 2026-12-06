// Isolated actual Worker + D1 integration; no production secrets, network,
// data or deployments. Uses only synthetic catalogue and provider responses.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {build} from "esbuild";
import {EBAY_BUDGET_SCHEMA} from "../backend/ebay-call-budget.js";
const origin="https://grailraven.com",path="/api/private/ebay/search",detailPath="/api/private/ebay/item";
const target={catalogueId:"ps1:fixture",game:"Example Game",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"any",completeness:"any",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const item={itemId:"v1|123456789012|0",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012",title:"Example Game PS1 PAL",price:{currency:"GBP",value:"20.00"},buyingOptions:["FIXED_PRICE"],seller:{username:"PRIVATE_SELLER"},image:{imageUrl:"https://i.ebayimg.com/images/test.jpg"}};
const calls=[];
const outboundService=async request=>{
 const u=new URL(request.url);calls.push(u.origin+u.pathname);
 assert.equal(u.origin,"https://api.ebay.com");
 if(u.pathname==="/identity/v1/oauth2/token")return Response.json({access_token:"fixture-token",expires_in:7200});
 assert.equal(request.headers.get("authorization"),"Bearer fixture-token");
 assert.equal(request.headers.get("X-EBAY-C-MARKETPLACE-ID"),"EBAY_GB");
 if(u.pathname==="/buy/browse/v1/item_summary/search")return Response.json({total:1,itemSummaries:[item]});
 if(decodeURIComponent(u.pathname)==="/buy/browse/v1/item/"+item.itemId)return Response.json(item);
 throw Error("unexpected outbound request");
};
const assets=async request=>{
 assert.equal(request.url,origin+"/catalogue-index.js");
 return new Response("// Generated from catalogue/base-catalogue.json.\nwindow.BASE_CATALOGUE_INDEX="+JSON.stringify([{id:target.catalogueId,title:target.game,platform:target.platform,coverage:"BASE_ONLY",aliases:[]}])+";\n");
};
// Miniflare's host-side service proxy can reject a browser Origin before the
// application Worker sees it. Reconstruct browser headers inside this isolated
// fixture wrapper only; the production handler and all gates remain unchanged.
const bundle=await build({stdin:{contents:`
 import app from "./backend/alerts-worker.js";
 export default {
  async fetch(request,env,ctx){
   const headers=new Headers(request.headers);
   for(const name of ["origin","sec-fetch-site"]){
    const fixture=headers.get("x-fixture-"+name);
    headers.delete("x-fixture-"+name);
    headers.delete(name);
    if(fixture!==null)headers.set(name,fixture);
   }
   return app.fetch(new Request(request,{headers}),env,ctx);
  }
 };
`,resolveDir:process.cwd(),sourcefile:"private-worker-fixture.mjs",loader:"js"},bundle:true,write:false,format:"esm",platform:"neutral",external:["node:*","cloudflare:*"]});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,workers:[{
 name:"private-search-fixture",modules:[{type:"ESModule",path:"worker.mjs",contents:bundle.outputFiles[0].text}],
 compatibilityDate:"2026-09-23",compatibilityFlags:["nodejs_compat","fetch_redirect_error"],outboundService,serviceBindings:{ASSETS:assets},d1Databases:["DB"],
 bindings:{PUBLIC_BRAND_DOMAIN:"grailraven.com",APP_ORIGIN:"self",MARKETPLACE_PROVIDER:"disabled",NOTIFICATION_PROVIDER:"disabled",EBAY_PRIVATE_SEARCH_ENABLED:"true",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",EBAY_PRODUCTION_CLIENT_ID:"fixture-id",EBAY_PRODUCTION_CLIENT_SECRET:"fixture-secret"}
}]}));
try{
 const db=await mf.getD1Database("DB","private-search-fixture");
 const schema=await readFile("backend/migrations/0001_initial.sql","utf8");
 const migration=await readFile("backend/migrations/0090_ebay_api_budget.sql","utf8");
 assert.equal(migration.slice(migration.indexOf("CREATE TABLE")).trim(),EBAY_BUDGET_SCHEMA.trim());
 for(const sql of (schema+"\n"+migration).replace(/^\s*--[^\n]*$/gm,"").split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 const stamp=new Date().toISOString(),expiry=new Date(Date.now()+86400000).toISOString();
 for(const [id,email,token] of [["owner","owner@example.com","owner-token"],["other","other@example.com","other-token"]]){
  await db.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").bind(id,email,email,stamp).run();
  await db.prepare("INSERT INTO sessions(id,user_id,token_hash,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?,?)").bind(id+"-session",id,createHash("sha256").update(token).digest("hex"),stamp,expiry,stamp).run();
 }
 const worker=await mf.getWorker("private-search-fixture");
 function post(token,{route=path,body=target,extra={}}={}){
  return worker.fetch(origin+route,{method:"POST",headers:{"x-fixture-origin":origin,"content-type":"application/json","x-grailraven-preview":"1","x-fixture-sec-fetch-site":"same-origin",...(token?{cookie:"__Host-rn_session="+token}:{}),...extra},body:JSON.stringify(body)});
 }
 const anonymous=await post(null);assert.equal(anonymous.status,404,"anonymous request: "+await anonymous.text());
 assert.equal((await post("other-token")).status,404);
 assert.equal((await post("owner-token",{extra:{"x-fixture-origin":"https://other.invalid"}})).status,404);
 const capability="/api/private/ebay/capability";
 assert.equal((await post(null,{route:capability,body:{}})).status,404);
 assert.equal((await post("other-token",{route:capability,body:{}})).status,404);
 assert.equal((await post("owner-token",{route:capability,body:{}})).status,204);
 assert.equal((await post("owner-token",{route:capability,body:{unexpected:true}})).status,400);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM ebay_api_budget").first()).n,0);
 assert.equal(calls.length,0);
 const search=await post("owner-token");assert.equal(search.status,200,"search status: "+await search.clone().text());assert.equal(search.headers.get("cache-control"),"private, no-store");
 const data=await search.json();assert.equal(data.candidates.length,1);assert.equal(data.candidates[0].tier,"NEEDS_REVIEW");assert.ok(!JSON.stringify(data).includes("PRIVATE_SELLER"));
 const detail=await post("owner-token",{route:detailPath,body:{...target,itemId:item.itemId}});
 assert.equal(detail.status,200);assert.equal((await detail.json()).candidate.itemId,item.itemId);
 assert.equal(calls.length,4);
 const reserved=await db.prepare("SELECT SUM(used) AS n FROM ebay_api_budget").first();assert.equal(reserved.n,2);
 await db.prepare("UPDATE ebay_api_budget SET used=30").run();
 assert.equal((await post("owner-token")).status,429);assert.equal(calls.length,4);
 await db.prepare("UPDATE sessions SET revoked_at=? WHERE user_id='owner'").bind(stamp).run();
 assert.equal((await post("owner-token")).status,404);
 assert.equal((await post("owner-token",{route:capability,body:{}})).status,404);
 for(const table of ["hunt_matches","notification_queue","monitor_runs"]){
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 }
 console.log("Actual isolated Worker/D1 owner-only eBay search, details, quota, session revocation and zero listing persistence passed.");
}finally{await mf.dispose();}
