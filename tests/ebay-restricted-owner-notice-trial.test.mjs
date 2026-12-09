import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
import {createRecurringReviewStore,RECURRING_POLICY} from "../backend/hunt-review-recurring-store.js";
import {createHuntScheduleStore} from "../backend/hunt-review-schedule-store.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {runRestrictedOwnerNoticeTrial} from "../backend/ebay-restricted-owner-notice-trial.js";
const schema=await Promise.all(["0001_initial.sql","0090_ebay_api_budget.sql","0091_hunt_review_consent.sql","0092_hunt_review_schedule.sql","0093_hunt_review_recurring_consent.sql"].map(p=>readFile(new URL("../backend/migrations/"+p,import.meta.url),"utf8")));
const stamp="2026-12-07T20:00:00.000Z";
const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const identityResolver=createCatalogueIdentityResolver([{id:target.catalogueId,title:target.game,platform:"PS1",coverage:"PALSCOUT_DEEP"}]);
async function fixture(){
 const sql=new DatabaseSync(":memory:");sql.exec(schema.join("\n"));
 const db={prepare(q){const stmt=sql.prepare(q);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)};}};}};
 let time=Date.parse(stamp);const now=()=>new Date(time);
 const consent=createReviewNoticeStore(db,{now}),recurring=createRecurringReviewStore(db,{now}),schedule=createHuntScheduleStore(db,{now});
 for(const [owner,id] of [["owner","a"],["owner","b"],["other","c"]]){
  sql.prepare("INSERT OR IGNORE INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run(owner,owner+"@example.com",owner+"@example.com",stamp);
  sql.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,owner,"Fixture",JSON.stringify(target),"ACTIVE",1,stamp,stamp,stamp);
  await consent.setConsent({huntId:id,ownerId:owner,revision:stamp,optedIn:true});
 }
 const grant=(id="a",ownerId="owner")=>recurring.grant({huntId:id,ownerId,revision:stamp,policyVersion:RECURRING_POLICY});
 let searches=0,sends=0;
 const options={enabled:true,deliveryEnabled:true,identityResolver,now,apiKey:"fixture",from:"Test <test@example.com>",
  client:{search:async(q,o)=>{searches++;assert.equal(o.newlyListed,true);return {rows:[{source:"ebay",externalId:"PRIVATE_FIXTURE",canonicalUrl:"PRIVATE_URL",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:50,itemOriginDate:new Date(time-60000).toISOString()}]};}},
  fetcher:async(url,init)=>{sends++;assert.equal(url,"https://api.resend.com/emails");assert.deepEqual(JSON.parse(init.body).to,["owner@example.com"]);assert.ok(!init.body.includes("PRIVATE_")&&!init.body.includes("SCES"));return Response.json({id:"fixture"});}
 };
 return {sql,db,now,consent,recurring,schedule,grant,options,advance:ms=>time+=ms,counts:()=>({searches,sends})};
}
test("preview opt-in alone never enrolls a recurring hunt; separate grant and disabled transport are enforced",async()=>{
 const f=await fixture();try{
  assert.equal((await runRestrictedOwnerNoticeTrial(f.db,"owner",{...f.options,enabled:false})).status,"DISABLED");
  assert.equal((await runRestrictedOwnerNoticeTrial(f.db,"owner",f.options)).claimed,0);
  assert.deepEqual(f.counts(),{searches:0,sends:0});
  assert.equal(await f.grant("c","owner"),false);
  assert.equal(await f.recurring.grant({huntId:"a",ownerId:"owner",revision:stamp,policyVersion:"wrong"}),false);
  assert.equal(await f.grant(),true);assert.equal(await f.grant("c","other"),true);
  const result=await runRestrictedOwnerNoticeTrial(f.db,"owner",{...f.options,deliveryEnabled:false});
  assert.equal(result.claimed,1);assert.equal(result.requests,1);assert.equal(result.accepted,0);assert.equal(result.diagnostics.deliveryEnabled,false);assert.equal(result.diagnostics.possibleCopy,1);assert.deepEqual(f.counts(),{searches:1,sends:0});
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='other'").get().n,0);
 }finally{f.sql.close();}
});
test("restricted mock trial connects recent search to consent-bound email, with duplicate suppression",async()=>{
 const f=await fixture();try{
  await f.grant();await f.grant("b");
  const first=await runRestrictedOwnerNoticeTrial(f.db,"owner",f.options);
  assert.deepEqual(first,{status:"RESTRICTED_TRIAL_EXERCISE",requests:1,claimed:2,accepted:1,unconfirmed:0,diagnostics:{deliveryEnabled:true,possibleCopy:2,reviewRequired:0,noCandidateInPage:0,checkUnavailable:0,deferredBudget:0,consentChanged:0,notEvaluated:0,emailBlocked:1,leaseNotCompleted:0,coverage:{normalizedRows:1,recentRows:1,undatedRows:0,hasMorePages:0,likelyRows:2,reviewRows:0,excludedRows:0,reviewReasons:{identity:0,platform:0,region:0,edition:0,completeness:0,language:0,price:0,other:0}}}});
  assert.deepEqual(f.counts(),{searches:1,sends:1});
  f.advance(60*60000);
  const second=await runRestrictedOwnerNoticeTrial(f.db,"owner",f.options);
  assert.equal(second.requests,1);assert.equal(second.accepted,0);assert.equal(second.diagnostics.emailBlocked,2);assert.deepEqual(f.counts(),{searches:2,sends:1});
  for(const table of ["hunt_matches","notification_queue","monitor_runs"])assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,1);
 }finally{f.sql.close();}
});
test("recurring withdrawal and regrant invalidate old lease; preview withdrawal removes recurring permission",async()=>{
 const f=await fixture();try{
  await f.grant();const claim=await f.schedule.claimDue("owner",{recurringOnly:true,limit:1});
  const args={...claim.hunts[0],ownerId:"owner",leaseId:claim.leaseId};
  assert.ok(await f.recurring.loadConsent(args));
  assert.equal(await f.grant(),true);assert.ok(await f.recurring.loadConsent(args));
  await f.recurring.withdraw({huntId:"a",ownerId:"owner"});await f.grant();
  assert.equal(await f.recurring.loadConsent(args),null);assert.equal(await f.recurring.claimSend(args,"old"),false);
  await f.consent.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
  await f.consent.setConsent({huntId:"a",ownerId:"owner",revision:stamp,optedIn:true});
  assert.equal((await runRestrictedOwnerNoticeTrial(f.db,"owner",f.options)).claimed,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_recurring_consent").get().n,0);
  assert.deepEqual(f.counts(),{searches:0,sends:0});
 }finally{f.sql.close();}
});
test("withdrawal during lookup blocks scheduled email even if consent is regranted",async()=>{
 const f=await fixture();try{
  await f.grant();
  const client={search:async(...args)=>{
   await f.recurring.withdraw({huntId:"a",ownerId:"owner"});await f.grant();return f.options.client.search(...args);
  }};
  const result=await runRestrictedOwnerNoticeTrial(f.db,"owner",{...f.options,client});
  assert.equal(result.requests,1);assert.equal(result.accepted,0);assert.equal(f.counts().sends,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,0);
 }finally{f.sql.close();}
});

test("expired recurring grants and mismatched designated recipient cannot dispatch",async()=>{
 const f=await fixture();try{
  await f.grant();
  const state=await f.recurring.getState({huntId:"a",ownerId:"owner"});
  assert.equal(state.optedIn,true);
  assert.equal((await runRestrictedOwnerNoticeTrial(f.db,"owner",{...f.options,expectedOwnerEmail:"other@example.com"})).requests,0);
  assert.equal(f.counts().sends,0);
  f.advance(86400001);
  assert.equal((await f.recurring.getState({huntId:"a",ownerId:"owner"})).optedIn,false);
  assert.equal((await runRestrictedOwnerNoticeTrial(f.db,"owner",f.options)).claimed,0);
  assert.equal(f.counts().sends,0);
 }finally{f.sql.close();}
});

test("owner trial diagnostic distinguishes empty results from handled upstream failure without leaking provider data",async()=>{
 for(const failure of [false,true]){
  const f=await fixture();try{
   await f.grant();
   const result=await runRestrictedOwnerNoticeTrial(f.db,"owner",{...f.options,client:{search:async()=>{if(failure)throw Error("PRIVATE_PROVIDER_ERROR");return {rows:[]};}}});
   assert.equal(result.requests,1);assert.equal(result.accepted,0);
   assert.equal(result.diagnostics.noCandidateInPage,failure?0:1);
   assert.equal(result.diagnostics.checkUnavailable,failure?1:0);
   assert.equal(result.diagnostics.emailBlocked,0);
   assert.equal(JSON.stringify(result).includes("PRIVATE_"),false);
   assert.equal(f.counts().sends,0);
  }finally{f.sql.close();}
 }
});

test("owner pilot can continue after five historic reservations but never exceed 100 in the rolling window",async()=>{
 const f=await fixture();try{
  await f.grant();
  const hour=Math.floor(f.now().getTime()/3600000);
  f.sql.prepare("INSERT INTO ebay_api_budget(hour_utc,lane,used) VALUES(?,?,?)").run(hour,"monitor",5);
  const options={...f.options,deliveryEnabled:false};
  const first=await runRestrictedOwnerNoticeTrial(f.db,"owner",options);
  assert.equal(first.requests,1);assert.equal(first.diagnostics.deferredBudget,0);
  assert.equal(f.sql.prepare("SELECT used FROM ebay_api_budget WHERE lane='monitor'").get().used,6);
  f.advance(60*60000);
  f.sql.prepare("UPDATE ebay_api_budget SET used=99 WHERE lane='monitor'").run();
  const last=await runRestrictedOwnerNoticeTrial(f.db,"owner",options);
  assert.equal(last.requests,1);assert.equal(f.sql.prepare("SELECT SUM(used) AS n FROM ebay_api_budget WHERE lane='monitor'").get().n,100);
  f.advance(60*60000);
  const denied=await runRestrictedOwnerNoticeTrial(f.db,"owner",options);
  assert.equal(denied.requests,0);assert.equal(denied.diagnostics.deferredBudget,1);
  assert.equal(f.counts().sends,0);
 }finally{f.sql.close();}
});
