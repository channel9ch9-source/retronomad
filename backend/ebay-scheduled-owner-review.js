// Unwired scheduling exercises. No cron, endpoint, notice dispatch or
// provider listing persistence. Clients are injected; tests use synthetic
// responses. Explicit enablement is required by the trusted caller.
import {createHuntScheduleStore} from "./hunt-review-schedule-store.js";
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
import {evaluateEbayHuntPlan} from "./ebay-hunt-evaluation.js";
import {createEbayCallBudget} from "./ebay-call-budget.js";

function validate({identityResolver,client,maxGroups,monitorLimit}){
 if(!identityResolver||typeof identityResolver.resolveTarget!=="function"||typeof client?.search!=="function"||
 !Number.isInteger(maxGroups)||maxGroups<1||maxGroups>3||
 !Number.isInteger(monitorLimit)||monitorLimit<1||monitorLimit>5)throw Error("invalid_scheduled_review");
}
async function evaluateClaims(db,store,claims,{identityResolver,client,now,maxGroups,monitorLimit,recentOnly=false}){
 const end=now().getTime();
 const recentWindow=recentOnly?{start:new Date(end-3600000).toISOString(),end:new Date(end).toISOString()}:null;
 const budget=createEbayCallBudget(db,{interactiveLimit:30,monitorLimit,now});
 const byId=new Map();
 for(const {ownerId,claim} of claims){
  for(const h of claim.hunts)byId.set(h.huntId,{...h,ownerId,leaseId:claim.leaseId});
 }
 const isEligible=async id=>Boolean(byId.has(id)&&await store.loadClaimedHunt(byId.get(id)));
 const hunts=[];
 for(const args of byId.values()){
  const hunt=await store.loadClaimedHunt(args);
  if(hunt)hunts.push(hunt);
 }
 const plan=planEbayHuntChecks(hunts,{identityResolver,now:now(),maxGroups,maxHunts:Math.max(1,byId.size)});
 const result=await evaluateEbayHuntPlan(plan,{identityResolver,client,reserve:lane=>budget.reserve(lane),isEligible,recentWindow});
 const byOutcome=new Map(result.outcomes.map(row=>[row.huntId,row]));
 const outcomes=[];
 // Advance only an exact still-valid lease. Deferred/unplanned cases retry
 // later without monopolising the front of the due queue; these are internal
 // development delays, not customer promises. Never persist result status.
 for(const args of byId.values()){
  const row=byOutcome.get(args.huntId);
  const delayMinutes=row&&["POSSIBLE_COPY","REVIEW_REQUIRED","NO_CANDIDATE_IN_PAGE"].includes(row.status)?60:15;
  if(await store.complete({...args,delayMinutes})&&row&&row.status!=="CONSENT_CHANGED"){
   outcomes.push({huntId:row.huntId,status:row.status,notificationEligible:false});
  }
 }
 return {status:"SCHEDULE_EXERCISE",requests:result.requests,claimed:byId.size,outcomes};
}
export async function runScheduledOwnerReview(db,ownerId,{enabled=false,identityResolver,client,now=()=>new Date(),limit=6,maxGroups=3,monitorLimit=5}={}){
 if(enabled!==true)return {status:"DISABLED",requests:0,claimed:0,outcomes:[]};
 validate({identityResolver,client,maxGroups,monitorLimit});
 if(!Number.isInteger(limit)||limit<1||limit>6)throw Error("invalid_scheduled_review");
 const store=createHuntScheduleStore(db,{now});
 const claim=await store.claimDue(ownerId,{limit});
 return evaluateClaims(db,store,[{ownerId,claim}],{identityResolver,client,now,maxGroups,monitorLimit});
}
// Trusted internal batch only. Bounded owner discovery + per-owner leases.
// At most six hunts: worst-case 5 D1 operations each, plus owner discovery,
// claims and budget reservation. Leave room under Workers Free 50 queries.
// Share catalogue game/platform requests, NOT individual target preferences.
// Return only aggregate counts, never cross-account hunt or user identifiers.
export async function runScheduledReviewBatch(db,{enabled=false,identityResolver,client,now=()=>new Date(),maxOwners=3,perOwner=2,maxGroups=3,monitorLimit=5,recentOnly=false}={}){
 if(enabled!==true)return {status:"DISABLED",requests:0,claimed:0,evaluated:0};
 validate({identityResolver,client,maxGroups,monitorLimit});
 if(typeof recentOnly!=="boolean"||!Number.isInteger(maxOwners)||maxOwners<1||maxOwners>3||!Number.isInteger(perOwner)||perOwner<1||perOwner>6||maxOwners*perOwner>6)throw Error("invalid_scheduled_batch");
 const store=createHuntScheduleStore(db,{now});
 const owners=await store.listDueOwners({limit:maxOwners});
 const claims=[];
 for(const ownerId of owners){
  const claim=await store.claimDue(ownerId,{limit:perOwner});
  if(claim.hunts.length)claims.push({ownerId,claim});
 }
 const result=await evaluateClaims(db,store,claims,{identityResolver,client,now,maxGroups,monitorLimit,recentOnly});
 return {status:"SCHEDULE_BATCH_EXERCISE",requests:result.requests,claimed:result.claimed,evaluated:result.outcomes.length};
}
