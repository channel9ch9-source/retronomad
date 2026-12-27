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
const item={itemId:"v1|123456789012|0",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012",title:"Example Game PS1 PAL",price:{currency:"GBP",value:"20.00"},buyingOptions:["FIXED_PRICE"],itemOriginDate:new Date(Date.now()-60000).toISOString(),seller:{username:"PRIVATE_SELLER"},image:{imageUrl:"https://i.ebayimg.com/images/test.jpg"},additionalImages:[{imageUrl:"https://i.ebayimg.com/images/another.jpg"}]};
const calls=[],emailCalls=[];
const outboundService=async request=>{
 const u=new URL(request.url);
 if(u.origin==="https://api.resend.com"){
  assert.equal(u.pathname,"/emails");assert.equal(request.method,"POST");
  assert.equal(request.headers.get("authorization"),"Bearer fixture-resend");
  const body=await request.json();assert.deepEqual(body.to,["owner@example.com"]);
  assert.match(body.subject,/TEST notification/);assert.match(body.text,/No marketplace match was detected or claimed/);
  assert.ok(!JSON.stringify(body).includes(item.itemId));assert.ok(!JSON.stringify(body).includes("PRIVATE_SELLER"));
  emailCalls.push(body.subject);return Response.json({id:"fixture-email"});
 }
 if(u.href===item.additionalImages[0].imageUrl)return new Response("fixture",{headers:{"content-type":"image/jpeg"}});
 calls.push(u.origin+u.pathname);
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
   // Fixture-only entry invokes the actual application scheduled handler.
   if(["1","disabled"].includes(request.headers.get("x-fixture-cron"))){
    const jobs=[];
    await app.scheduled({scheduledTime:Date.now(),cron:"0 * * * *"},{...env,HUNT_REVIEW_RECURRING_TRIAL_ENABLED:request.headers.get("x-fixture-cron")==="1"?"true":"false",HUNT_REVIEW_TRIAL_UNTIL:new Date(Date.now()+3600000).toISOString(),HUNT_REVIEW_RECURRING_EMAIL_ENABLED:"false"},{waitUntil(p){jobs.push(p);}});
    await Promise.all(jobs);return Response.json({ok:true});
   }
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
 bindings:{PUBLIC_BRAND_DOMAIN:"grailraven.com",APP_ORIGIN:"self",MARKETPLACE_PROVIDER:"disabled",NOTIFICATION_PROVIDER:"disabled",EBAY_PRIVATE_SEARCH_ENABLED:"true",HUNT_REVIEW_PRIVATE_ENABLED:"true",HUNT_REVIEW_DRY_RUN_ENABLED:"true",HUNT_REVIEW_EMAIL_TEST_ENABLED:"true",HUNT_REVIEW_RECURRING_PREVIEW_ENABLED:"true",RESEND_API_KEY:"fixture-resend",AUTH_EMAIL_FROM:"Test <test@example.com>",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",EBAY_PRODUCTION_CLIENT_ID:"fixture-id",EBAY_PRODUCTION_CLIENT_SECRET:"fixture-secret"}
}]}));
try{
 const db=await mf.getD1Database("DB","private-search-fixture");
 const schema=await readFile("backend/migrations/0001_initial.sql","utf8");
 const migration=await readFile("backend/migrations/0090_ebay_api_budget.sql","utf8");
 assert.equal(migration.slice(migration.indexOf("CREATE TABLE")).trim(),EBAY_BUDGET_SCHEMA.trim());
 const consentMigration=await readFile("backend/migrations/0091_hunt_review_consent.sql","utf8");
 for(const sql of (schema+"\n"+migration+"\n"+consentMigration).replace(/^\s*--[^\n]*$/gm,"").split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 for(const p of ["0092_hunt_review_schedule.sql","0093_hunt_review_recurring_consent.sql"]){
  const text=(await readFile("backend/migrations/"+p,"utf8")).replace(/^\s*--[^\n]*$/gm,"").trim(),start=text.indexOf("CREATE TRIGGER");
  for(const sql of text.slice(0,start).split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
  for(const sql of text.slice(start).split(/(?<=END;)\s*(?=CREATE TRIGGER)/).map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 }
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
 const nonOwner=await post("other-token",{route:capability,body:{}});
 assert.equal(nonOwner.status,404);
 assert.ok(![...nonOwner.headers.keys()].some(k=>k.startsWith("x-grailraven-")));
 const initialAllowance=await post("owner-token",{route:capability,body:{}});
 assert.equal(initialAllowance.status,204);
 assert.equal(initialAllowance.headers.get("x-grailraven-search-remaining"),"30");
 assert.equal(initialAllowance.headers.get("x-grailraven-search-full-at"),null);
 assert.equal((await post("owner-token",{route:capability,body:{unexpected:true}})).status,400);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM ebay_api_budget").first()).n,0);
 assert.equal(calls.length,0);
 const consentRoute="/api/private/hunts/review-consent";
 const consent=(token,body,extra={})=>post(token,{route:consentRoute,body,extra});
 for(const [id,owner] of [["hunt-owner","owner"],["hunt-other","other"]]){
  await db.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,owner,"Example",JSON.stringify(target),"ACTIVE",1,stamp,stamp,stamp).run();
 }
 assert.equal((await consent(null,{action:"capability"})).status,404);
 assert.equal((await consent("other-token",{action:"capability"})).status,404);
 assert.equal((await consent("owner-token",{action:"capability"},{"x-fixture-origin":"https://other.invalid"})).status,404);
 assert.deepEqual(await (await consent("owner-token",{action:"capability"})).json(),{available:true,monitoringEnabled:false,deliveryEnabled:false,dryRunAvailable:true,emailTestAvailable:true,recurringTrialAvailable:true,recurringMonitoringConfigured:false,recurringDeliveryConfigured:false});
 assert.equal((await consent("owner-token",{action:"read",huntId:"hunt-other"})).status,404);
 assert.equal((await consent("owner-token",{action:"set",huntId:"hunt-other",revision:stamp,optedIn:true})).status,409);
 assert.equal((await (await consent("owner-token",{action:"read",huntId:"hunt-owner"})).json()).optedIn,false);
 assert.equal((await consent("owner-token",{action:"set",huntId:"hunt-owner",revision:"stale",optedIn:true})).status,409);
 assert.equal((await (await consent("owner-token",{action:"set",huntId:"hunt-owner",revision:stamp,optedIn:true})).json()).optedIn,true);
 assert.equal((await (await consent("owner-token",{action:"read",huntId:"hunt-owner"})).json()).optedIn,true);
 assert.equal((await (await consent("owner-token",{action:"set",huntId:"hunt-owner",optedIn:false})).json()).optedIn,false);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").first()).n,0);
 assert.equal(calls.length,0);
 console.log("Actual isolated Worker/D1 private consent: owner authorization, revision check, opt-in and withdrawal passed without outbound calls.");
 const recurringBody={action:"recurring-set",huntId:"hunt-owner",optedIn:true,revision:stamp,policyVersion:"possible-copy-review-v1"};
 assert.equal((await consent(null,recurringBody)).status,404);
 assert.equal((await consent("other-token",recurringBody)).status,404);
 assert.equal((await consent("owner-token",{...recurringBody,huntId:"hunt-other"})).status,409);
 assert.equal((await consent("owner-token",{...recurringBody,policyVersion:"wrong"})).status,400);
 assert.equal((await consent("owner-token",recurringBody)).status,409);
 assert.equal((await (await consent("owner-token",{action:"set",huntId:"hunt-owner",revision:stamp,optedIn:true})).json()).optedIn,true);
 const grant=await (await consent("owner-token",recurringBody)).json();assert.equal(grant.optedIn,true);assert.ok(grant.expiresAt);
 // Invoke actual scheduled handler through fixture-only dispatch. Owner has
 // recurring consent and synthetic listing data; email gate remains off.
 const fixtureCron=await worker.fetch(origin+"/",{headers:{"x-fixture-cron":"1"}});
 assert.equal(fixtureCron.status,200);assert.equal(calls.length,2);assert.equal(emailCalls.length,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='owner'").first()).n,1);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='other'").first()).n,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").first()).n,0);
 await db.prepare("DELETE FROM ebay_api_budget").run();calls.length=0;
 console.log("Actual application scheduled handler: designated-owner recurring lookup with delivery disabled passed.");

 assert.equal((await (await consent("owner-token",{action:"recurring-read",huntId:"hunt-owner"})).json()).optedIn,true);
 assert.equal((await (await consent("owner-token",{action:"recurring-set",huntId:"hunt-owner",optedIn:false})).json()).optedIn,false);
 await consent("owner-token",{action:"set",huntId:"hunt-owner",optedIn:false});
 assert.equal(calls.length,0);assert.equal(emailCalls.length,0);
 console.log("Actual isolated Worker/D1 recurring owner controls: auth, explicit consent, policy version, withdrawal, zero network passed.");

 // Manual dry-run with the same real Worker, isolated D1 and synthetic eBay.
 assert.equal((await consent(null,{action:"dry-run"})).status,404);
 assert.equal((await consent("other-token",{action:"dry-run"})).status,404);
 assert.equal((await consent("owner-token",{action:"dry-run"},{"x-fixture-origin":"https://other.invalid"})).status,404);
 const empty=await consent("owner-token",{action:"dry-run"});assert.equal(empty.status,200);
 assert.equal((await empty.json()).requests,0);
 assert.equal(calls.length,0);
 await db.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind("hunt-owner-two","owner","Another example",JSON.stringify({...target,maxDeliveredGbp:10}),"ACTIVE",1,stamp,stamp,stamp).run();
 for(const id of ["hunt-owner","hunt-owner-two"])assert.equal((await consent("owner-token",{action:"set",huntId:id,revision:stamp,optedIn:true})).status,200);
 const dry=await consent("owner-token",{action:"dry-run"});assert.equal(dry.status,200,"dry run status: "+await dry.clone().text());
 const dryResult=await dry.json();
 assert.equal(dryResult.status,"DRY_RUN");assert.equal(dryResult.requests,1);
 assert.equal(dryResult.outcomes.length,2);
 assert.deepEqual(Object.fromEntries(dryResult.outcomes.map(x=>[x.huntId,x.status])),{"hunt-owner":"REVIEW_REQUIRED","hunt-owner-two":"NO_CANDIDATE_IN_PAGE"});
 assert.ok(dryResult.outcomes.every(x=>x.notificationEligible===false));
 assert.ok(!JSON.stringify(dryResult).includes("PRIVATE_SELLER"));assert.ok(!JSON.stringify(dryResult).includes(item.itemId));
 assert.equal(calls.length,2);
 assert.equal((await db.prepare("SELECT SUM(used) AS n FROM ebay_api_budget WHERE lane='monitor'").first()).n,1);
 await db.prepare("UPDATE ebay_api_budget SET used=5 WHERE lane='monitor'").run();
 const blockedDry=await consent("owner-token",{action:"dry-run"});
 assert.equal(blockedDry.status,200);
 const blockedResult=await blockedDry.json();assert.equal(blockedResult.requests,0);assert.ok(blockedResult.outcomes.every(x=>x.status==="DEFERRED_BUDGET"));
 assert.equal(calls.length,2);
 for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"]){
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 }
 console.log("Actual isolated Worker/D1 manual monitoring dry-run: shared lookup, individual filters, quota, owner isolation and no persistence or delivery passed.");
 const search=await post("owner-token",{extra:{"x-grailraven-photos":"1"}});assert.equal(search.status,200,"search status: "+await search.clone().text());assert.equal(search.headers.get("cache-control"),"private, no-store");
 const data=await search.json();assert.equal(data.candidates.length,1);assert.equal(data.candidates[0].tier,"LIKELY_MATCH");assert.equal(data.candidates[0].copyEvidence.englishMaterials,"UNKNOWN");assert.ok(data.candidates[0].cautions.includes("Catalogue title recognized; detailed physical-release reference coverage is limited."));assert.ok(!JSON.stringify(data).includes("PRIVATE_SELLER"));
 const photo={route:"/api/private/ebay/photo",body:data.candidates[0].photoGrants[0]};
 assert.equal(photo.body.url,item.additionalImages[0].imageUrl);
 assert.equal(data.candidates[0].gallery,undefined);
 assert.equal((await post("other-token",photo)).status,404);
 assert.equal((await post("owner-token",{...photo,extra:{"x-fixture-origin":"https://other.invalid"}})).status,404);
 assert.equal(await (await post("owner-token",photo)).text(),"fixture");
 const detail=await post("owner-token",{route:detailPath,body:{...target,itemId:item.itemId}});
 assert.equal(search.headers.get("x-grailraven-search-remaining"),"29");
 assert.equal(detail.headers.get("x-grailraven-search-remaining"),"28");
 assert.equal(detail.status,200);assert.equal((await detail.json()).candidate.itemId,item.itemId);
 assert.equal(calls.length,6);
 const reserved=await db.prepare("SELECT SUM(used) AS n FROM ebay_api_budget WHERE lane=\'interactive\'").first();assert.equal(reserved.n,2);
 const beforeExpanded=calls.length;
 assert.equal((await post("other-token",{body:{...target,discovery:"expanded"}})).status,404);
 assert.equal(calls.length,beforeExpanded);
 const expanded=await post("owner-token",{body:{...target,discovery:"expanded"}});
 assert.equal(expanded.status,200,await expanded.clone().text());
 const expandedResult=await expanded.json();
 assert.equal(expandedResult.candidates.length,1);
 assert.equal(expandedResult.discovery.completed,3);
 assert.equal(expandedResult.discovery.duplicates,2);
 assert.equal(expandedResult.discovery.additionalUnique,0);
 assert.equal(expanded.headers.get("x-grailraven-search-remaining"),"25");
 assert.equal(expanded.headers.get("x-grailraven-search-limit"),"30");
 assert.ok(Date.parse(expanded.headers.get("x-grailraven-search-full-at"))>Date.now());
 assert.equal((await db.prepare("SELECT SUM(used) AS n FROM ebay_api_budget WHERE lane='interactive'").first()).n,5);
 assert.equal(calls.length,beforeExpanded+4);
 console.log("Actual isolated Worker/D1 expanded private search: 3 reserved Browse calls, duplicate removal, owner isolation passed.");
 await db.prepare("UPDATE ebay_api_budget SET used=30").run();
 const exhausted=await post("owner-token",{route:capability,body:{}});
 assert.equal(exhausted.headers.get("x-grailraven-search-remaining"),"0");
 assert.equal(exhausted.status,204);
 assert.equal((await post("owner-token")).status,429);assert.equal((await post("owner-token",{body:{...target,discovery:"expanded"}})).status,429);assert.equal(calls.length,beforeExpanded+4);
 const emailBody={action:"test-email",huntId:"hunt-owner",revision:stamp};
 assert.equal((await consent(null,emailBody)).status,404);
 assert.equal((await consent("other-token",emailBody)).status,404);
 assert.equal((await consent("owner-token",{...emailBody,recipient:"other@example.com"})).status,400);
 assert.equal((await (await consent("owner-token",{...emailBody,huntId:"hunt-other"})).json()).status,"BLOCKED");
 assert.equal((await (await consent("owner-token",{...emailBody,revision:"stale"})).json()).status,"BLOCKED");
 assert.equal(emailCalls.length,0);
 const two=await Promise.all([consent("owner-token",emailBody),consent("owner-token",emailBody)]);
 const statuses=await Promise.all(two.map(async x=>(await x.json()).status));
 assert.deepEqual(statuses.sort(),["ACCEPTED","BLOCKED"]);assert.equal(emailCalls.length,1);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").first()).n,1);
 assert.equal(calls.length,beforeExpanded+4);
 console.log("Actual isolated Worker/D1 synthetic email: owner consent, fixed recipient, concurrent daily cap and mock Resend acceptance passed.");
 await db.prepare("UPDATE sessions SET revoked_at=? WHERE user_id='owner'").bind(stamp).run();
 assert.equal((await post("owner-token")).status,404);
 assert.equal((await post("owner-token",{route:capability,body:{}})).status,404);
 assert.equal((await consent("owner-token",{action:"capability"})).status,404);
 assert.equal((await consent("owner-token",emailBody)).status,404);assert.equal(emailCalls.length,1);
 for(const table of ["hunt_matches","notification_queue","monitor_runs"]){
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 }
 console.log("Actual isolated Worker/D1 owner-only eBay search, details, quota, session revocation and zero listing persistence passed.");
 // Legacy fallback may write its own run status, so exercise it only after
 // the private-path no-persistence assertions have completed.
 const beforeDisabledCalls=calls.length,beforeDisabledEmails=emailCalls.length;
 const disabledCron=await worker.fetch(origin+"/",{headers:{"x-fixture-cron":"disabled"}});
 assert.equal(disabledCron.status,200);assert.equal(calls.length,beforeDisabledCalls);assert.equal(emailCalls.length,beforeDisabledEmails);
 console.log("Actual scheduled handler: disabled private trial produces heartbeat and no outbound calls.");
}finally{await mf.dispose();}
