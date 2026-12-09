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
