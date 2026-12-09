// Isolated actual Workers/D1 scheduler integration. No production secrets,
// no live providers, no runtime route in the deployed application.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {build} from "esbuild";
const bundle=await build({stdin:{contents:`
 import {runScheduledOwnerReview,runScheduledReviewBatch} from "./backend/ebay-scheduled-owner-review.js";
 import {createReviewNoticeStore} from "./backend/hunt-review-notice-store.js";
 import {createRecurringReviewStore,RECURRING_POLICY} from "./backend/hunt-review-recurring-store.js";
 import {runRestrictedOwnerNoticeTrial} from "./backend/ebay-restricted-owner-notice-trial.js";
 import {createCatalogueIdentityResolver} from "./backend/catalogue-identity.js";
 const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1"};
 const identityResolver=createCatalogueIdentityResolver([{id:target.catalogueId,title:target.game,platform:target.platform,coverage:"PALSCOUT_DEEP"}]);
 const listing={source:"ebay",externalId:"PRIVATE_FIXTURE_ITEM",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:50,canonicalUrl:"PRIVATE_FIXTURE_URL"};
 export default {async fetch(request,env){
  const {owner,stamp,enabled,withdraw=false,batch=false,trial=false,grantId,grantRevision,deliveryEnabled=false}=await request.json();
  const now=()=>new Date(stamp);
  const store=createReviewNoticeStore(env.DB,{now});
  const recurring=createRecurringReviewStore(env.DB,{now});
  if(grantId)return Response.json({granted:await recurring.grant({huntId:grantId,ownerId:owner,revision:grantRevision,policyVersion:RECURRING_POLICY})});
  let calls=0,sends=0;
  const options={enabled,identityResolver,now,monitorLimit:2,client:{search:async()=>{
   calls++;
   if(withdraw){
    const old=await store.getConsentState("a",owner);
    await store.setConsent({huntId:"a",ownerId:owner,optedIn:false});
    await store.setConsent({huntId:"a",ownerId:owner,revision:old.revision,optedIn:true});
   }
   return {total:1,rows:[trial?{...listing,itemOriginDate:new Date(now().getTime()-60000).toISOString()}:listing]};
  }}};
  if(trial){
   const result=await runRestrictedOwnerNoticeTrial(env.DB,owner,{...options,deliveryEnabled,apiKey:"fixture",from:"Test <test@example.com>",fetcher:async(url,init)=>{
    if(url!=="https://api.resend.com/emails")throw Error("unexpected transport");
    const payload=JSON.parse(init.body);
    if(payload.to[0]!=="owner@example.com"||init.body.includes("PRIVATE_"))throw Error("bad transport payload");
    sends++;return Response.json({id:"fixture"});
   }});
   return Response.json({calls,sends,...result});
  }
  const result=batch?await runScheduledReviewBatch(env.DB,options):await runScheduledOwnerReview(env.DB,owner,options);
  return Response.json({calls,...result});
 }};
 `,resolveDir:process.cwd(),sourcefile:"schedule-fixture.mjs",loader:"js"},bundle:true,write:false,format:"esm",platform:"neutral",external:["node:*","cloudflare:*"]});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,workers:[{
 name:"schedule-fixture",modules:[{type:"ESModule",path:"worker.mjs",contents:bundle.outputFiles[0].text}],
 compatibilityDate:"2026-09-23",compatibilityFlags:["nodejs_compat"],d1Databases:["DB"],
 outboundService:async()=>{throw Error("No network permitted in scheduling fixture");}
}]}));
try{
 const db=await mf.getD1Database("DB","schedule-fixture");
 const schema=await Promise.all(["0001_initial.sql","0090_ebay_api_budget.sql","0091_hunt_review_consent.sql","0092_hunt_review_schedule.sql","0093_hunt_review_recurring_consent.sql"].map(p=>readFile("backend/migrations/"+p,"utf8")));
 // Keep each trigger body intact; a naive semicolon split corrupts it.
 const withoutComments=s=>s.replace(/^\s*--[^\n]*$/gm,"").trim();
 for(const sql of schema.slice(0,3).map(withoutComments).join("\n").split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 for(const raw of schema.slice(3)){
  const schedule=withoutComments(raw),triggerStart=schedule.indexOf("CREATE TRIGGER");
  assert.ok(triggerStart>0);
  for(const sql of schedule.slice(0,triggerStart).split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
  for(const sql of schedule.slice(triggerStart).split(/(?<=END;)\s*(?=CREATE TRIGGER)/).map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 }
 const stamp="2026-12-07T20:00:00.000Z",later="2026-12-07T21:00:00.000Z";
 const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
 for(const owner of ["owner","other"])await db.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").bind(owner,owner+"@example.com",owner+"@example.com",stamp).run();
 for(const [id,owner,price,opted] of [["a","owner",null,true],["b","owner",30,true],["legacy","owner",null,false],["other-hunt","other",null,true]]){
  await db.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,owner,"Fixture",JSON.stringify({...target,...(price?{maxDeliveredGbp:price}:{})}),"ACTIVE",1,stamp,stamp,stamp).run();
  if(opted)await db.prepare("INSERT INTO hunt_review_consent(hunt_id,owner_id,hunt_revision,opted_in,changed_at) VALUES(?,?,?,?,?)").bind(id,owner,stamp,1,stamp).run();
 }
 const worker=await mf.getWorker("schedule-fixture");
 async function run(extra={}){
  const response=await worker.fetch("https://fixture.invalid/",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({owner:"owner",stamp,enabled:true,...extra})});
  assert.equal(response.status,200,await response.clone().text());return response.json();
 }
 assert.equal((await run({enabled:false})).status,"DISABLED");
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule").first()).n,0);
 const concurrent=await Promise.all([run(),run()]);
 assert.equal(concurrent.reduce((n,x)=>n+x.calls,0),1);
 assert.equal(concurrent.reduce((n,x)=>n+x.claimed,0),2);
 const first=concurrent.find(x=>x.claimed===2);
 assert.deepEqual(first.outcomes.map(x=>[x.huntId,x.status]).sort(),[["a","POSSIBLE_COPY"],["b","NO_CANDIDATE_IN_PAGE"]]);
 assert.ok(first.outcomes.every(x=>x.notificationEligible===false));
 assert.ok(!JSON.stringify(first).includes("PRIVATE_FIXTURE"));
 assert.equal((await run()).claimed,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='other'").first()).n,0);
 const next=await run({stamp:later,withdraw:true});
 assert.equal(next.calls,1);assert.deepEqual(next.outcomes.map(x=>x.huntId),["b"]);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE hunt_id='a'").first()).n,0);
 const quota=await run({stamp:later});
 assert.equal(quota.calls,0);assert.equal(quota.outcomes[0].status,"DEFERRED_BUDGET");
 assert.equal((await db.prepare("SELECT SUM(used) AS n FROM ebay_api_budget WHERE lane='monitor'").first()).n,2);
 for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"])assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 // Reset first-party schedule/budget fixture only, then exercise a cross-account batch.
 await db.prepare("DELETE FROM hunt_review_schedule").run();
 await db.prepare("DELETE FROM ebay_api_budget").run();
 const multi=await run({batch:true});
 assert.deepEqual(multi,{calls:1,status:"SCHEDULE_BATCH_EXERCISE",requests:1,claimed:3,evaluated:3});
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='other'").first()).n,1);
 for(const table of ["hunt_matches","notification_queue","monitor_runs","hunt_review_dispatch"])assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 // Actual D1 separate recurring consent and mock transport path.
 await db.prepare("DELETE FROM hunt_review_schedule").run();
 await db.prepare("DELETE FROM ebay_api_budget").run();
 const notEnrolled=await run({trial:true,deliveryEnabled:true});
 assert.equal(notEnrolled.claimed,0);assert.equal(notEnrolled.sends,0);assert.equal(notEnrolled.calls,0);
 assert.equal((await run({grantId:"other-hunt",grantRevision:stamp})).granted,false);
 assert.equal((await run({grantId:"a",grantRevision:stamp})).granted,true);
 assert.equal((await run({grantId:"b",grantRevision:stamp})).granted,true);
 const sent=await run({trial:true,deliveryEnabled:true});
 assert.deepEqual(sent,{calls:1,sends:1,status:"RESTRICTED_TRIAL_EXERCISE",requests:1,claimed:2,accepted:1,unconfirmed:0,diagnostics:{deliveryEnabled:true,possibleCopy:1,reviewRequired:0,noCandidateInPage:1,checkUnavailable:0,deferredBudget:0,consentChanged:0,notEvaluated:0,emailBlocked:0,leaseNotCompleted:0,coverage:{normalizedRows:1,recentRows:1,undatedRows:0,hasMorePages:0,likelyRows:1,reviewRows:0,excludedRows:1,reviewReasons:{identity:0,platform:0,region:0,edition:0,completeness:0,language:0,price:0,other:0}}}});
 const repeated=await run({trial:true,deliveryEnabled:true,stamp:later});
 assert.equal(repeated.calls,1);assert.equal(repeated.sends,0);assert.equal(repeated.accepted,0);assert.equal(repeated.diagnostics.emailBlocked,1);
 const revoked=await run({trial:true,deliveryEnabled:true,stamp:"2026-12-07T22:00:00.000Z",withdraw:true});
 assert.equal(revoked.calls,1);assert.equal(revoked.sends,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_recurring_consent WHERE hunt_id='a'").first()).n,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").first()).n,1);
 for(const table of ["hunt_matches","notification_queue","monitor_runs"])assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
 console.log("Actual isolated Worker/D1 recurring trial: separate consent, recent search, one mock email, duplicate cooldown and revocation passed.");
 // Verify D1's foreign-key cascades on the real proposed schedule table.
 await db.prepare("DELETE FROM users WHERE id='owner'").run();
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id=\'owner\'").first()).n,0);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM hunt_review_recurring_consent WHERE owner_id=\'owner\'").first()).n,0);
 console.log("Actual isolated Worker/D1 schedule exercise: atomic concurrent claims, shared search, filters, due timing, withdrawal/re-opt-in, quota and erasure passed; no network or real email.");
}finally{await mf.dispose();}
