// Controlled owner-only dry run. Not connected to cron or a live route.
// Caller must authenticate the owner and authorize the provider before use.
// No provider content is retained; no notice or monitoring state is written.
import {loadOwnerHuntPlan} from "./ebay-owner-hunt-plan.js";
import {evaluateEbayHuntPlan} from "./ebay-hunt-evaluation.js";
import {createReviewNoticeStore} from "./hunt-review-notice-store.js";
import {createEbayCallBudget} from "./ebay-call-budget.js";
export async function runOwnerHuntDryRun(db,ownerId,{enabled=false,identityResolver,client,now=new Date(),limit=50,maxGroups=3,monitorLimit=5}={}){
 if(enabled!==true)return {status:"DISABLED",requests:0,outcomes:[]};
 if(!identityResolver||!client||typeof client.search!=="function"||
 !Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(maxGroups)||maxGroups<1||maxGroups>3||
 !Number.isInteger(monitorLimit)||monitorLimit<1||monitorLimit>5)throw Error("invalid_owner_dry_run");
 const {plan,revisions,moreDue}=await loadOwnerHuntPlan(db,ownerId,{identityResolver,now,limit,maxGroups,manual:true});
 const store=createReviewNoticeStore(db);
 const budget=createEbayCallBudget(db,{interactiveLimit:30,monitorLimit});
 const isEligible=async id=>{
  const state=await store.getConsentState(id,ownerId);
  return state?.optedIn===true&&state.revision===revisions.get(id);
 };
 const result=await evaluateEbayHuntPlan(plan,{identityResolver,client,reserve:lane=>budget.reserve(lane),isEligible});
 // Recheck again before exposing any outcome to the authenticated caller.
 const outcomes=[];
 for(const row of result.outcomes){
  let allowed=false;try{allowed=await isEligible(row.huntId);}catch{}
  if(allowed)outcomes.push(row);
 }
 return {...result,outcomes,moreDue:moreDue||result.skipped.deferred>0};
}
