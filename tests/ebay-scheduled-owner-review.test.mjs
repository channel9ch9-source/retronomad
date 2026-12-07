import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {runScheduledOwnerReview} from "../backend/ebay-scheduled-owner-review.js";
import {createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {evaluateEbayHuntPlan} from "../backend/ebay-hunt-evaluation.js";
import {planEbayHuntChecks} from "../backend/ebay-hunt-plan.js";
const schema=await Promise.all(["0001_initial.sql","0090_ebay_api_budget.sql","0091_hunt_review_consent.sql","0092_hunt_review_schedule.sql"].map(p=>readFile(new URL("../backend/migrations/"+p,import.meta.url),"utf8")));
const revision="2026-12-07T20:00:00.000Z";
const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const identityResolver=createCatalogueIdentityResolver([{id:target.catalogueId,title:target.game,platform:"PS1",coverage:"PALSCOUT_DEEP"}]);
const listing={source:"ebay",externalId:"PRIVATE_SYNTHETIC_ID",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:50,canonicalUrl:"PRIVATE_SYNTHETIC_URL"};
async function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec(schema.join("\n"));
 const db={prepare(query){const stmt=sql.prepare(query);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)};}};}};
 let clock=Date.parse(revision);const now=()=>new Date(clock);
 const store=createReviewNoticeStore(db,{now});
 for(const owner of ["owner","other"])sql.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run(owner,owner+"@example.com",owner+"@example.com",revision);
 for(const [id,owner,price,consent] of [["a","owner",null,true],["b","owner",30,true],["legacy","owner",null,false],["other-hunt","other",null,true]]){
  sql.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,owner,"Fixture",JSON.stringify({...target,...(price?{maxDeliveredGbp:price}:{})}),"ACTIVE",1,revision,revision,revision);
  if(consent)await store.setConsent({huntId:id,ownerId:owner,revision,optedIn:true});
 }
 return {sql,db,store,now,advance:ms=>clock+=ms};
}
test("scheduled exercise claims due owner hunts, shares lookup, honours filters and waits until next due",async()=>{
 const f=await fixture();try{
  let calls=0;const client={search:async()=>{calls++;return {total:1,rows:[listing]};}};
  const args={identityResolver,client,now:f.now,monitorLimit:1};
  assert.equal((await runScheduledOwnerReview(f.db,"owner",args)).status,"DISABLED");
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule").get().n,0);
  const first=await runScheduledOwnerReview(f.db,"owner",{...args,enabled:true});
  assert.equal(first.claimed,2);assert.equal(first.requests,1);assert.equal(calls,1);
  assert.deepEqual(first.outcomes.map(x=>[x.huntId,x.status]).sort(),[["a","POSSIBLE_COPY"],["b","NO_CANDIDATE_IN_PAGE"]]);
  assert.ok(first.outcomes.every(x=>x.notificationEligible===false));assert.ok(!JSON.stringify(first).includes("PRIVATE_"));
  assert.equal((await runScheduledOwnerReview(f.db,"owner",{...args,enabled:true})).claimed,0);
  f.advance(60*60000);
  const deferred=await runScheduledOwnerReview(f.db,"owner",{...args,enabled:true});
  assert.equal(deferred.requests,0);assert.equal(calls,1);assert.ok(deferred.outcomes.every(x=>x.status==="DEFERRED_BUDGET"));
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE next_due_at=?").get("2026-12-07T21:15:00.000Z").n,2);
  for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"])assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='other'").get().n,0);
 }finally{f.sql.close();}
});
test("withdrawal and same-revision re-opt-in during lookup cannot reuse old lease",async()=>{
 const f=await fixture();try{
  const client={search:async()=>{
   await f.store.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
   await f.store.setConsent({huntId:"a",ownerId:"owner",revision,optedIn:true});
   return {total:1,rows:[listing]};
  }};
  const result=await runScheduledOwnerReview(f.db,"owner",{enabled:true,identityResolver,client,now:f.now});
  assert.equal(result.requests,1);assert.deepEqual(result.outcomes.map(x=>x.huntId),["b"]);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE hunt_id='a'").get().n,0);
 }finally{f.sql.close();}
});
test("withdrawal while reserving quota suppresses upstream search",async()=>{
 let active=true,calls=0;
 const plan=planEbayHuntChecks([{id:"a",status:"ACTIVE",alertRequested:true,target}],{identityResolver});
 const result=await evaluateEbayHuntPlan(plan,{
  identityResolver,client:{search:async()=>{calls++;return {rows:[]};}},reserve:async()=>{active=false;return true;},isEligible:async()=>active
 });
 assert.equal(calls,0);assert.equal(result.requests,0);assert.equal(result.outcomes[0].status,"CONSENT_CHANGED");
});
