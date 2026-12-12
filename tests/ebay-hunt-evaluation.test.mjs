import test from "node:test";
import assert from "node:assert/strict";
import {evaluateEbayHuntBatch,evaluateEbayHuntPlan} from "../backend/ebay-hunt-evaluation.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const identityResolver=createCatalogueIdentityResolver([{id:"ps1:ff7",title:"Final Fantasy VII",platform:"PS1",coverage:"PALSCOUT_DEEP"}]);
const target={game:"Final Fantasy VII",catalogueId:"ps1:ff7",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const hunt=(id,patch={})=>({id,status:"ACTIVE",alertRequested:true,target,...patch});
test("one shared lookup evaluates different requirements without returning listing data or enabling alerts",async()=>{
 let calls=0,budget=0;
 const client={search:async()=>{calls++;return {total:1,rows:[{source:"ebay",externalId:"PRIVATE_LISTING",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",currency:"GBP",itemPrice:50,canonicalUrl:"PRIVATE_URL"}]};}};
 const result=await evaluateEbayHuntBatch([hunt("a"),hunt("b",{target:{...target,maxDeliveredGbp:30}}),hunt("c",{status:"PAUSED"})],{enabled:true,identityResolver,client,reserve:async lane=>{assert.equal(lane,"monitor");budget++;return true;}});
 assert.equal(calls,1);assert.equal(budget,1);assert.equal(result.requests,1);
 assert.equal(result.outcomes[0].status,"POSSIBLE_COPY");assert.equal(result.outcomes[1].status,"NO_CANDIDATE_IN_PAGE");
 assert.ok(result.outcomes.every(x=>x.notificationEligible===false));assert.ok(!JSON.stringify(result).includes("PRIVATE_"));
});
test("disabled, exhausted or failed checks do not leak provider details or send alerts",async()=>{
 const client={search:async()=>{throw Error("PRIVATE_TOKEN");}};
 const args={identityResolver,client,reserve:async()=>false};
 assert.equal((await evaluateEbayHuntBatch([hunt("a")],args)).status,"DISABLED");
 const blocked=await evaluateEbayHuntBatch([hunt("a")],{...args,enabled:true});assert.equal(blocked.requests,0);assert.equal(blocked.outcomes[0].status,"DEFERRED_BUDGET");
 const failed=await evaluateEbayHuntBatch([hunt("a")],{...args,enabled:true,reserve:async()=>true});assert.equal(failed.outcomes[0].status,"CHECK_UNAVAILABLE");assert.ok(!JSON.stringify(failed).includes("PRIVATE_TOKEN"));
});

test("opt-in diagnostics distinguish freshness and missing evidence without exposing listing data",async()=>{
 const end="2026-12-09T13:00:00Z",start="2026-12-09T12:00:00Z";
 const rows=[{source:"ebay",externalId:"PRIVATE_LISTING",title:"Final Fantasy VII PS1 PAL",currency:"GBP",itemPrice:50,itemOriginDate:"2026-12-09T12:30:00Z"},{source:"ebay",externalId:"PRIVATE_OLD",title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867",itemOriginDate:"2026-12-09T11:30:00Z"},{source:"ebay",externalId:"PRIVATE_UNDATED",title:"Final Fantasy VII PS1 PAL"}];
 const plan={groups:[{query:target,hunts:[{huntId:"a",target}]}],skipped:{}};
 const result=await evaluateEbayHuntPlan(plan,{identityResolver,client:{search:async()=>({rows,hasMore:true})},reserve:async()=>true,recentWindow:{start,end},includeDiagnostics:true});
 assert.equal(result.requests,1);assert.equal(result.outcomes[0].status,"REVIEW_REQUIRED");assert.equal(result.coverage.normalizedRows,3);assert.equal(result.coverage.recentRows,1);assert.equal(result.coverage.undatedRows,1);assert.equal(result.coverage.hasMorePages,1);assert.equal(result.coverage.reviewRows,1);assert.equal(result.coverage.reviewReasons.edition,1);assert.equal(result.coverage.reviewReasons.completeness,1);assert.ok(!JSON.stringify(result).includes("PRIVATE_"));assert.ok(!JSON.stringify(result).includes("Final Fantasy"));
 const ordinary=await evaluateEbayHuntPlan(plan,{identityResolver,client:{search:async()=>({rows:[]})},reserve:async()=>true});assert.equal(Object.hasOwn(ordinary,"coverage"),false);
});

test("bounded detail evidence can resolve a review without changing the matching gate",async()=>{
 const recentWindow={start:"2026-12-09T12:00:00Z",end:"2026-12-09T13:00:00Z"};
 const summary={source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL",currency:"GBP",itemPrice:50,itemOriginDate:"2026-12-09T12:30:00Z"};
 const detail={...summary,title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867"};
 const plan={groups:[{query:target,hunts:[{huntId:"a",target},{huntId:"b",target}]}],skipped:{}};
 let detailCalls=0,reservations=0;
 const args={identityResolver,client:{search:async()=>({rows:[summary]}),getItem:async id=>{assert.equal(id,summary.externalId);detailCalls++;return detail;}},reserve:async()=>{reservations++;return true;},recentWindow,includeDiagnostics:true,maxDetails:2};
 const result=await evaluateEbayHuntPlan(plan,args);
 assert.equal(result.requests,2);assert.equal(reservations,2);assert.equal(detailCalls,1);assert.equal(result.coverage.detailRetrieved,1);assert.equal(result.coverage.likelyRows,2);assert.ok(result.outcomes.every(r=>r.status==="POSSIBLE_COPY"&&!r.notificationEligible));assert.ok(!JSON.stringify(result).includes(summary.externalId));
 detailCalls=0;reservations=0;
 const denied=await evaluateEbayHuntPlan(plan,{...args,reserve:async()=>++reservations===1});assert.equal(denied.requests,1);assert.equal(detailCalls,0);assert.equal(denied.coverage.detailBudgetBlocked,1);assert.ok(denied.outcomes.every(r=>r.status==="REVIEW_REQUIRED"));
 const failed=await evaluateEbayHuntPlan(plan,{...args,client:{...args.client,getItem:async()=>{throw Error("PRIVATE_ERROR");}}});assert.equal(failed.requests,2);assert.equal(failed.coverage.detailUnavailable,1);assert.ok(failed.outcomes.every(r=>r.status==="REVIEW_REQUIRED"));assert.ok(!JSON.stringify(failed).includes("PRIVATE_ERROR"));
 const gone=await evaluateEbayHuntPlan(plan,{...args,client:{...args.client,getItem:async()=>null}});assert.ok(gone.outcomes.every(r=>r.status==="NO_CANDIDATE_IN_PAGE"));
 let permitted=true;
 const revoked=await evaluateEbayHuntPlan(plan,{...args,client:{...args.client,getItem:async()=>{permitted=false;return detail;}},isEligible:async()=>permitted});assert.ok(revoked.outcomes.every(r=>r.status==="CONSENT_CHANGED"));
});

test("a possible copy must also pass private seller checks on the same snapshot, without additional requests",async()=>{
 const title="Final Fantasy VII PS1 PAL UK black label CIB SCES-00867";
 const listing={source:"ebay",externalId:"v1|123456789012|0",title,itemOriginDate:"2026-12-09T12:30:00Z"};
 const plan={groups:[{query:target,hunts:[{huntId:"a",target}]}],skipped:{}};
 const recentWindow={start:"2026-12-09T12:00:00Z",end:"2026-12-09T13:00:00Z"};
 for(const sellerDescriptionEvidence of ["Disc 2 is missing.","Includes 3 games.","Manual was lost.","Bonus disc is missing.","Includes both games.","Case is missing."]){
  let reserved=0;
  const client={search:async()=>({rows:[{...listing,sellerDescriptionEvidence}]}),getItem:async()=>assert.fail("unplanned detail")};
  const result=await evaluateEbayHuntPlan(plan,{identityResolver,client,recentWindow,maxDetails:2,includeDiagnostics:true,reserve:()=>{reserved++;return true;}});
  assert.equal(result.requests,1);assert.equal(reserved,1);
  assert.equal(result.coverage.likelyRows,0);
  assert.equal(result.coverage.reviewRows+result.coverage.excludedRows,1);
  assert.equal(result.outcomes[0].notificationEligible,false);
  assert.notEqual(result.outcomes[0].status,"POSSIBLE_COPY");
  assert.ok(!JSON.stringify(result).includes(listing.externalId));
 }
 // A positive private-only interpretation must not upgrade the original check.
 const extra={...listing,title:"Final Fantasy VII PS1 PAL UK CIB",sellerDescriptionEvidence:"Original UK release."};
 const result=await evaluateEbayHuntPlan(plan,{identityResolver,client:{search:async()=>({rows:[extra]})},reserve:()=>true});
 assert.equal(result.outcomes[0].status,"REVIEW_REQUIRED");
});
test("identical hunts share final decisions only within one lookup",async()=>{
 let resolutions=0,lookups=0;
 const resolver={...identityResolver,resolveTarget(t){resolutions++;return identityResolver.resolveTarget(t);}};
 const hunts=["a","b"].map(huntId=>({huntId,target:{...target}}));
 const plan={groups:[{query:target,hunts}],skipped:{}};
 const title="Final Fantasy VII PS1 PAL UK black label CIB SCES-00867";
 const client={search:async()=>({rows:[{source:"ebay",title,sellerDescriptionEvidence:lookups++?"Case is missing.":""}]})};
 const run=()=>evaluateEbayHuntPlan(plan,{identityResolver:resolver,client,reserve:()=>true,includeDiagnostics:true});
 const first=await run();
 assert.equal(first.coverage.likelyRows,2);
 const shared=resolutions;
 assert.ok(shared>0);
 plan.groups[0].hunts=hunts.slice(0,1);
 const second=await run();
 assert.equal(resolutions,shared*2);
 assert.equal(second.coverage.likelyRows,0);
 assert.equal(second.outcomes[0].notificationEligible,false);
});

test("throttling stops all further reservations in the batch and preserves withdrawal",async()=>{
 const recentWindow={start:"2026-12-09T12:00:00Z",end:"2026-12-09T13:00:00Z"};
 const rows=[1,2].map(i=>({source:"ebay",externalId:"v1|12345678901"+i+"|0",title:"Final Fantasy VII PS1 PAL",itemOriginDate:"2026-12-09T12:30:00Z"}));
 const plan={groups:["a","b","withdrawn"].map(huntId=>({query:target,hunts:[{huntId,target}]})),skipped:{}};
 for(const stage of ["search","detail"]){
  let reservations=0;
  const throttle=()=>{throw Object.assign(Error("PRIVATE"),{status:429});};
  const client={search:async()=>stage==="search"?throttle():{rows},getItem:throttle};
  const result=await evaluateEbayHuntPlan(plan,{identityResolver,client,reserve:()=>{reservations++;return true;},isEligible:id=>id!=="withdrawn",recentWindow,maxDetails:2});
  assert.equal(reservations,stage==="search"?1:2);
  assert.equal(result.requests,reservations);
  assert.deepEqual(result.outcomes.map(r=>r.status),[stage==="search"?"CHECK_UNAVAILABLE":"REVIEW_REQUIRED","CHECK_UNAVAILABLE","CONSENT_CHANGED"]);
  assert.ok(result.outcomes.every(r=>!r.notificationEligible));
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
 }
});

test("identical hunts share preview work and distinguish a gone listing from a failed credential check",async()=>{
 const recentWindow={start:"2026-12-09T12:00:00Z",end:"2026-12-09T13:00:00Z"};
 const summary={source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL",itemOriginDate:"2026-12-09T12:30:00Z"};
 async function check(count,code,status){
  let resolutions=0;
  const resolver={...identityResolver,resolveTarget(t){resolutions++;return identityResolver.resolveTarget(t);}};
  const plan={groups:[{query:target,hunts:Array.from({length:count},(_,i)=>({huntId:String(i),target:{...target}}))}],skipped:{}};
  const client={search:async()=>({rows:[summary]}),getItem:async()=>{throw Object.assign(Error("PRIVATE"),{code,status});}};
  const result=await evaluateEbayHuntPlan(plan,{identityResolver:resolver,client,reserve:()=>true,recentWindow,maxDetails:2});
  assert.equal(result.requests,2);
  assert.equal(result.outcomes.length,count);
  assert.ok(result.outcomes.every(r=>r.status===(code==="browse_http"?"NO_CANDIDATE_IN_PAGE":"REVIEW_REQUIRED")));
  return resolutions;
 }
 const single=await check(1,"browse_http",404);
 assert.ok(single>0);
 assert.equal(await check(2,"browse_http",410),single);
 await check(2,"oauth_http",404);
});

test("unconfirmed delivery cannot justify a capped hunt detail lookup or a price notice",async()=>{
 const recentWindow={start:"2026-12-09T12:00:00Z",end:"2026-12-09T13:00:00Z"};
 const summary={source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL",itemOriginDate:"2026-12-09T12:30:00Z",itemPrice:20,currency:"GBP",postageEstimate:0,deliveredGbp:null};
 const capped={huntId:"a",target:{...target,maxDeliveredGbp:30}};
 let calls=0;
 const client={search:async()=>({rows:[summary]}),getItem:async()=>{calls++;return {...summary,title:"Final Fantasy VII PS1 PAL UK black label CIB SCES-00867"};}};
 const run=hunts=>evaluateEbayHuntPlan({groups:[{query:target,hunts}],skipped:{}},{identityResolver,client,reserve:()=>true,recentWindow,maxDetails:2});
 const single=await run([capped]);
 assert.equal(single.requests,1);assert.equal(calls,0);
 assert.equal(single.outcomes[0].status,"REVIEW_REQUIRED");
 const mixed=await run([capped,{huntId:"b",target}]);
 assert.equal(mixed.requests,2);assert.equal(calls,1);
 assert.deepEqual(mixed.outcomes.map(h=>h.status),["REVIEW_REQUIRED","POSSIBLE_COPY"]);
 assert.ok(mixed.outcomes.every(h=>!h.notificationEligible));
});
