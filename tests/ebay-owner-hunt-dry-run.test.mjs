import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {runOwnerHuntDryRun} from "../backend/ebay-owner-hunt-dry-run.js";
import {createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {deliverHuntReviewNotice} from "../backend/ebay-hunt-email.js";
const schema=await Promise.all(["0001_initial.sql","0090_ebay_api_budget.sql","0091_hunt_review_consent.sql"].map(p=>readFile(new URL("../backend/migrations/"+p,import.meta.url),"utf8")));
const now=new Date(),revision=now.toISOString();
const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const identityResolver=createCatalogueIdentityResolver([{id:target.catalogueId,title:target.game,platform:"PS1",coverage:"PALSCOUT_DEEP"}]);
const listing={source:"ebay",externalId:"PRIVATE_SYNTHETIC_ID",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:50,canonicalUrl:"PRIVATE_SYNTHETIC_URL"};
async function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec(schema.join("\n"));
 const db={prepare(query){const stmt=sql.prepare(query);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)};}};}};
 const store=createReviewNoticeStore(db);
 for(const owner of ["owner","other"])sql.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run(owner,owner+"@example.com",owner+"@example.com",revision);
 for(const [id,owner,price,consent] of [["a","owner",null,true],["b","owner",30,true],["legacy","owner",null,false],["other-hunt","other",null,true]]){
  sql.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,owner,"Fixture",JSON.stringify({...target,...(price?{maxDeliveredGbp:price}:{})}),"ACTIVE",1,revision,revision,revision);
  if(consent)assert.equal((await store.setConsent({huntId:id,ownerId:owner,revision,optedIn:true})).optedIn,true);
 }
 return {sql,db,store};
}
test("owner dry run connects stored hunts, one shared search, distinct filters and real quota reservation",async()=>{
 const f=await fixture();
 try{
  let calls=0;
  const client={search:async()=>{calls++;return {total:1,rows:[listing]};}};
  const args={identityResolver,client,now,monitorLimit:1};
  assert.equal((await runOwnerHuntDryRun(f.db,"owner",args)).status,"DISABLED");
  const result=await runOwnerHuntDryRun(f.db,"owner",{...args,enabled:true});
  assert.equal(calls,1);assert.equal(result.requests,1);
  assert.deepEqual(result.outcomes.map(x=>[x.huntId,x.status]),[["a","POSSIBLE_COPY"],["b","NO_CANDIDATE_IN_PAGE"]]);
  assert.ok(result.outcomes.every(x=>x.notificationEligible===false));assert.ok(!JSON.stringify(result).includes("PRIVATE_"));
  const blocked=await runOwnerHuntDryRun(f.db,"owner",{...args,enabled:true});
  assert.equal(blocked.requests,0);assert.equal(calls,1);assert.ok(blocked.outcomes.every(x=>x.status==="DEFERRED_BUDGET"));
  for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"])assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM saved_hunts WHERE last_checked_at IS NOT NULL").get().n,0);
 }finally{f.sql.close();}
});
test("withdrawal during lookup suppresses the outcome and never queues a message",async()=>{
 const f=await fixture();
 try{
  const client={search:async()=>{await f.store.setConsent({huntId:"a",ownerId:"owner",optedIn:false});return {total:1,rows:[listing]};}};
  const result=await runOwnerHuntDryRun(f.db,"owner",{enabled:true,identityResolver,client,now});
  assert.equal(result.requests,1);assert.deepEqual(result.outcomes.map(x=>x.huntId),["b"]);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,0);
 }finally{f.sql.close();}
});
test("synthetic possible-copy outcome can exercise consent-bound mock email transport, not real delivery",async()=>{
 const f=await fixture();
 try{
  const result=await runOwnerHuntDryRun(f.db,"owner",{enabled:true,identityResolver,client:{search:async()=>({total:1,rows:[listing]})},now});
  const candidate=result.outcomes.find(x=>x.status==="POSSIBLE_COPY");assert.ok(candidate);assert.equal(candidate.notificationEligible,false);
  let sends=0;
  // Deliberately constructed TEST-ONLY notice. Production dry-run outcomes
  // remain ineligible; this test does not introduce any live dispatch bridge.
  const notice={id:"fixture-notice",huntId:candidate.huntId,ownerId:"owner",huntRevision:revision,kind:"POSSIBLE_COPY_REVIEW",notificationEligible:true,createdAt:now.toISOString()};
  const options={enabled:true,apiKey:"synthetic",from:"Test <test@example.com>",now,loadConsent:f.store.loadConsent,claimSend:f.store.claimSend,fetcher:async(url,init)=>{
   sends++;assert.equal(url,"https://api.resend.com/emails");const data=JSON.parse(init.body);assert.deepEqual(data.to,["owner@example.com"]);assert.ok(!init.body.includes("PRIVATE_"));assert.match(data.text,/not a verified match/);return Response.json({id:"synthetic"});
  }};
  assert.equal((await deliverHuntReviewNotice(notice,options)).status,"ACCEPTED");
  assert.equal((await deliverHuntReviewNotice(notice,options)).status,"BLOCKED");assert.equal(sends,1);
 }finally{f.sql.close();}
});
