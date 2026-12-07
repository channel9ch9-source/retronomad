// Unwired single-owner scheduling exercise. No cron, endpoint, notice dispatch,
// cross-account iteration, or provider listing persistence. Inject a client;
// tests use synthetic responses. Explicit enablement is required by caller.
import {createHuntScheduleStore} from "./hunt-review-schedule-store.js";
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
import {evaluateEbayHuntPlan} from "./ebay-hunt-evaluation.js";
import {createEbayCallBudget} from "./ebay-call-budget.js";

export async function runScheduledOwnerReview(db,ownerId,{enabled=false,identityResolver,client,now=()=>new Date(),limit=25,maxGroups=3,monitorLimit=5}={}){
 if(enabled!==true)return {status:"DISABLED",requests:0,claimed:0,outcomes:[]};
 if(!identityResolver||typeof identityResolver.resolveTarget!=="function"||typeof client?.search!=="function"||
 !Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(maxGroups)||maxGroups<1||maxGroups>3||
 !Number.isInteger(monitorLimit)||monitorLimit<1||monitorLimit>5)throw Error("invalid_scheduled_review");
 const store=createHuntScheduleStore(db,{now});
 const budget=createEbayCallBudget(db,{interactiveLimit:30,monitorLimit,now});
 const claim=await store.claimDue(ownerId,{limit});
 const byId=new Map(claim.hunts.map(h=>[h.huntId,{...h,ownerId,leaseId:claim.leaseId}]));
 const isEligible=async id=>Boolean(byId.has(id)&&await store.loadClaimedHunt(byId.get(id)));
 const hunts=[];
 for(const args of byId.values()){
  const hunt=await store.loadClaimedHunt(args);
  if(hunt)hunts.push(hunt);
 }
 const plan=planEbayHuntChecks(hunts,{identityResolver,now:now(),maxGroups,maxHunts:limit});
 const result=await evaluateEbayHuntPlan(plan,{identityResolver,client,reserve:lane=>budget.reserve(lane),isEligible});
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
 return {status:"SCHEDULE_EXERCISE",requests:result.requests,claimed:claim.hunts.length,outcomes};
}
