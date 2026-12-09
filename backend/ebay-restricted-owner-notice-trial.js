// Unwired restricted owner trial. No route, cron or default transport.
// Trusted caller must separately approve provider use and authenticate the
// designated owner before calling. Preview consent alone is insufficient.
import {createHuntScheduleStore} from "./hunt-review-schedule-store.js";
import {createRecurringReviewStore} from "./hunt-review-recurring-store.js";
import {createEbayCallBudget} from "./ebay-call-budget.js";
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
import {evaluateEbayHuntPlan} from "./ebay-hunt-evaluation.js";
import {deliverHuntReviewNotice} from "./ebay-hunt-email.js";
import {normalizeEmail,validEmail} from "./auth-core.js";
export async function runRestrictedOwnerNoticeTrial(db,ownerId,{enabled=false,deliveryEnabled=false,identityResolver,client,fetcher,apiKey,from,expectedOwnerEmail=null,trialUntil=null,maxDetails=0,now=()=>new Date()}={}){
 if(enabled!==true)return {status:"DISABLED",requests:0,claimed:0,accepted:0,unconfirmed:0};
 if((expectedOwnerEmail!==null&&!validEmail(normalizeEmail(expectedOwnerEmail)))||(trialUntil!==null&&!Number.isFinite(Date.parse(trialUntil)))||typeof deliveryEnabled!=="boolean"||typeof identityResolver?.resolveTarget!=="function"||typeof client?.search!=="function"||
   (deliveryEnabled&&(typeof fetcher!=="function"||!apiKey||!from)))throw Error("invalid_restricted_trial");
 const schedule=createHuntScheduleStore(db,{now}),recurring=createRecurringReviewStore(db,{now});
 // Owner-only pilot: permit uninterrupted hourly checks while retaining a hard cap.
 const budget=createEbayCallBudget(db,{interactiveLimit:30,monitorLimit:100,now});
 const claim=await schedule.claimDue(ownerId,{limit:2,recurringOnly:true});
 const byId=new Map(claim.hunts.map(h=>[h.huntId,{...h,ownerId,leaseId:claim.leaseId}]));
 const loadAllowed=async args=>{if(trialUntil!==null&&now().getTime()>=Date.parse(trialUntil))return null;const c=await recurring.loadConsent(args);return c&&(expectedOwnerEmail===null||normalizeEmail(c.email)===normalizeEmail(expectedOwnerEmail))?c:null;};
 const eligible=async id=>Boolean(byId.has(id)&&await loadAllowed(byId.get(id)));
 const hunts=[];
 for(const args of byId.values()){
  if(!await loadAllowed(args))continue;
  const h=await schedule.loadClaimedHunt(args);if(h)hunts.push(h);
 }
 const end=now().getTime(),recentWindow={start:new Date(end-3600000).toISOString(),end:new Date(end).toISOString()};
 const plan=planEbayHuntChecks(hunts,{identityResolver,now:now(),maxGroups:1,maxHunts:2});
 const evaluated=await evaluateEbayHuntPlan(plan,{identityResolver,client,reserve:lane=>budget.reserve(lane),isEligible:eligible,recentWindow,includeDiagnostics:true,maxDetails});
 const outcomes=new Map(evaluated.outcomes.map(row=>[row.huntId,row]));
 // Aggregate operational outcomes only: no hunt IDs, listing data or provider errors.
 const diagnostics={deliveryEnabled,possibleCopy:0,reviewRequired:0,noCandidateInPage:0,checkUnavailable:0,deferredBudget:0,consentChanged:0,notEvaluated:0,emailBlocked:0,leaseNotCompleted:0,coverage:evaluated.coverage};
 const countKeys={POSSIBLE_COPY:"possibleCopy",REVIEW_REQUIRED:"reviewRequired",NO_CANDIDATE_IN_PAGE:"noCandidateInPage",CHECK_UNAVAILABLE:"checkUnavailable",DEFERRED_BUDGET:"deferredBudget",CONSENT_CHANGED:"consentChanged"};
 let accepted=0,unconfirmed=0;
 for(const args of byId.values()){
  const row=outcomes.get(args.huntId);
  const countKey=Object.hasOwn(countKeys,row?.status)?countKeys[row.status]:"notEvaluated";
  diagnostics[countKey]++;
  // Only fresh seller-supported candidates, never verified-match alerts.
  // Do not expose eligibility in dry-run output or accept a caller notice.
  if(deliveryEnabled&&row?.status==="POSSIBLE_COPY"){
   if(!await eligible(args.huntId))diagnostics.emailBlocked++;
   else {
   const notice={id:crypto.randomUUID(),huntId:args.huntId,ownerId:args.ownerId,huntRevision:args.revision,kind:"POSSIBLE_COPY_REVIEW",notificationEligible:true,createdAt:now().toISOString()};
   const result=await deliverHuntReviewNotice(notice,{enabled:true,apiKey,from,fetcher,now:now(),
    loadConsent:async(huntId,ownerId)=>huntId===args.huntId&&ownerId===args.ownerId?loadAllowed(args):null,
    claimSend:async input=>input.huntId===args.huntId&&input.ownerId===args.ownerId&&input.huntRevision===args.revision?recurring.claimSend(args,input.noticeId):false});
   if(result.status==="ACCEPTED")accepted++;
   else if(result.status==="DELIVERY_UNCONFIRMED")unconfirmed++;
   else diagnostics.emailBlocked++;
   }
  }
  // The hourly cron must not skip every second tick because completion took
  // a few seconds. A 45-minute due delay leaves room for hourly invocation.
  const delayMinutes=row&&["POSSIBLE_COPY","REVIEW_REQUIRED","NO_CANDIDATE_IN_PAGE"].includes(row.status)?45:15;
  if(!await schedule.complete({...args,delayMinutes}))diagnostics.leaseNotCompleted++;
 }
 return {status:"RESTRICTED_TRIAL_EXERCISE",requests:evaluated.requests,claimed:claim.hunts.length,accepted,unconfirmed,diagnostics};
}
