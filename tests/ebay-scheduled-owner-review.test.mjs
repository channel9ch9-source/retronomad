import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {runScheduledOwnerReview,runScheduledReviewBatch} from "../backend/ebay-scheduled-owner-review.js";
import {createHuntScheduleStore} from "../backend/hunt-review-schedule-store.js";
import {deliverHuntReviewNotice} from "../backend/ebay-hunt-email.js";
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

test("bounded batch shares game searches across accounts and returns only aggregate counts",async()=>{
 const f=await fixture();try{
  let calls=0;
  const args={identityResolver,client:{search:async query=>{calls++;assert.equal(query.catalogueId,target.catalogueId);assert.equal(query.maxDeliveredGbp,undefined);return {total:1,rows:[listing]};}},now:f.now};
  assert.equal((await runScheduledReviewBatch(f.db,args)).status,"DISABLED");
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule").get().n,0);
  const result=await runScheduledReviewBatch(f.db,{...args,enabled:true});
  assert.deepEqual(result,{status:"SCHEDULE_BATCH_EXERCISE",requests:1,claimed:3,evaluated:3});
  assert.equal(calls,1);assert.ok(!JSON.stringify(result).includes("other-hunt"));
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule").get().n,3);
  assert.equal((await runScheduledReviewBatch(f.db,{...args,enabled:true})).claimed,0);
  for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"])assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
 }finally{f.sql.close();}
});
test("oldest due account selection and per-account bounds give another account a turn",async()=>{
 const f=await fixture();try{
  let calls=0;
  const args={enabled:true,identityResolver,client:{search:async()=>{calls++;return {rows:[]};}},now:f.now,maxOwners:1,perOwner:1};
  // Give the other account an earlier eligible revision.
  const earlier="2026-12-07T19:00:00.000Z";
  f.sql.prepare("UPDATE saved_hunts SET client_updated_at=? WHERE id='other-hunt'").run(earlier);
  await f.store.setConsent({huntId:"other-hunt",ownerId:"other",revision:earlier,optedIn:true});
  assert.equal((await runScheduledReviewBatch(f.db,args)).claimed,1);
  assert.equal(f.sql.prepare("SELECT owner_id FROM hunt_review_schedule").get().owner_id,"other");
  assert.equal((await runScheduledReviewBatch(f.db,args)).claimed,1);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='owner'").get().n,1);
  assert.equal(calls,2);
  await assert.rejects(runScheduledReviewBatch(f.db,{...args,maxOwners:10,perOwner:10}),/invalid_scheduled_batch/);
 }finally{f.sql.close();}
});

test("recent-listing exercise uses origin time, excludes old, missing and future dates, and never makes alerts eligible",async()=>{
 const plan=planEbayHuntChecks([{id:"a",status:"ACTIVE",alertRequested:true,target}],{identityResolver});
 const window={start:"2026-12-07T19:00:00.000Z",end:"2026-12-07T20:00:00.000Z"};
 const run=async rows=>evaluateEbayHuntPlan(plan,{identityResolver,recentWindow:window,reserve:async()=>true,client:{search:async(q,options)=>{assert.equal(options.newlyListed,true);return {rows};}}});
 const old=await run([listing,{...listing,itemOriginDate:window.start},{...listing,itemOriginDate:"2026-12-07T20:00:00.001Z"}]);
 assert.equal(old.outcomes[0].status,"NO_CANDIDATE_IN_PAGE");
 const fresh=await run([{...listing,itemOriginDate:"2026-12-07T19:59:00.000Z"}]);
 assert.equal(fresh.outcomes[0].status,"POSSIBLE_COPY");
 assert.equal(fresh.outcomes[0].notificationEligible,false);
 assert.ok(!JSON.stringify(fresh).includes("PRIVATE_"));
});

test("free-plan sized exercise rejects oversized requests and stays below D1 query ceiling",async()=>{
 const f=await fixture();try{
  let queries=0;
  const db={prepare(sql){queries++;return f.db.prepare(sql);}};
  const args={enabled:true,identityResolver,client:{search:async()=>({rows:[]})},now:f.now};
  await assert.rejects(runScheduledReviewBatch(db,{...args,maxOwners:3,perOwner:3}),/invalid_scheduled_batch/);
  await assert.rejects(runScheduledOwnerReview(db,"owner",{...args,limit:7}),/invalid_scheduled_review/);
  for(let i=0;i<3;i++){
   const id="extra-"+i,owner=i===0?"other":"owner";
   f.sql.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,owner,"Fixture",JSON.stringify(target),"ACTIVE",1,revision,revision,revision);
   await f.store.setConsent({huntId:id,ownerId:owner,revision,optedIn:true});
  }
  const result=await runScheduledReviewBatch(db,{...args,maxOwners:2,perOwner:3});
  assert.equal(result.claimed,5);assert.ok(queries<45,"query count: "+queries);
 }finally{f.sql.close();}
});
test("TEST ONLY: a fresh candidate can reach mock transport once, while withdrawal invalidates the old lease",async()=>{
 const f=await fixture();try{
  const schedule=createHuntScheduleStore(f.db,{now:f.now});
  const claim=await schedule.claimDue("owner",{limit:2});
  const byId=new Map(claim.hunts.map(h=>[h.huntId,{...h,ownerId:"owner",leaseId:claim.leaseId}]));
  const hunts=[];for(const args of byId.values())hunts.push(await schedule.loadClaimedHunt(args));
  const plan=planEbayHuntChecks(hunts,{identityResolver,now:f.now()});
  const result=await evaluateEbayHuntPlan(plan,{identityResolver,recentWindow:{start:"2026-12-07T19:00:00.000Z",end:revision},
   client:{search:async()=>({rows:[{...listing,itemOriginDate:"2026-12-07T19:59:00.000Z"}]})},
   reserve:async()=>true,isEligible:async id=>Boolean(await schedule.loadClaimedHunt(byId.get(id)))});
  const candidate=result.outcomes.find(x=>x.status==="POSSIBLE_COPY");
  assert.equal(candidate.huntId,"a");assert.equal(candidate.notificationEligible,false);
  const args=byId.get(candidate.huntId);
  // Synthetic notice exists ONLY in this test. No production bridge grants
  // notification eligibility or treats preview opt-in as recurring consent.
  const notice={id:"notice-fixture",huntId:args.huntId,ownerId:args.ownerId,huntRevision:args.revision,kind:"POSSIBLE_COPY_REVIEW",notificationEligible:true,createdAt:revision};
  let sends=0;
  const options={enabled:true,apiKey:"synthetic",from:"Test <test@example.com>",now:f.now(),
   loadConsent:async(huntId,ownerId)=>await schedule.loadClaimedHunt(args)?f.store.loadConsent(huntId,ownerId):null,
   claimSend:async input=>Boolean(await schedule.loadClaimedHunt(args))&&await f.store.claimSend(input),
   fetcher:async(url,init)=>{sends++;assert.equal(url,"https://api.resend.com/emails");assert.deepEqual(JSON.parse(init.body).to,["owner@example.com"]);assert.ok(!init.body.includes("PRIVATE_"));return Response.json({id:"synthetic"});}
  };
  const attempts=await Promise.all([deliverHuntReviewNotice(notice,options),deliverHuntReviewNotice({...notice,id:"notice-duplicate"},options)]);
  assert.deepEqual(attempts.map(x=>x.status).sort(),["ACCEPTED","BLOCKED"]);assert.equal(sends,1);
  await f.store.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
  await f.store.setConsent({huntId:"a",ownerId:"owner",revision,optedIn:true});
  assert.equal((await deliverHuntReviewNotice({...notice,id:"notice-replay"},options)).status,"BLOCKED");
  assert.equal(sends,1);
  for(const table of ["hunt_matches","notification_queue","monitor_runs"])assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,1);
 }finally{f.sql.close();}
});
