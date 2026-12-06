// Private shared-check executor. No scheduler, writes, email delivery or
// persistence of listing data. Do not use the incumbent monitor's listing queue.
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
import {searchEbayCandidates} from "./ebay-browse-provider.js";
export async function evaluateEbayHuntBatch(hunts,{enabled=false,identityResolver,client,reserve,now=new Date(),limit=20,maxGroups=25,maxHunts=250}={}){
 if(!enabled)return {status:"DISABLED",outcomes:[],requests:0};
 if(!client||typeof client.search!=="function"||typeof reserve!=="function"||!Number.isInteger(limit)||limit<1||limit>50)throw Error("invalid_monitor_configuration");
 const plan=planEbayHuntChecks(hunts,{identityResolver,now,maxGroups,maxHunts});
 const outcomes=[];let requests=0;
 for(const group of plan.groups){
  let allowed=false;
  try{allowed=await reserve("monitor")===true;}catch{}
  if(!allowed){
   outcomes.push(...group.hunts.map(h=>({huntId:h.huntId,status:"DEFERRED_BUDGET",notificationEligible:false})));
   continue;
  }
  requests++;
  try{
   // Shared query does not include individual user filters. Keep the result
   // only in this group and run each hunt's actual preferences separately.
   const result=await client.search(group.query,{limit,offset:0});
   if(!Array.isArray(result?.rows)||result.rows.length>limit)throw Error("invalid_provider_result");
   for(const hunt of group.hunts){
    const evaluated=await searchEbayCandidates(hunt.target,{client:{search:async()=>result},identityResolver,limit});
    const likely=evaluated.rows.some(r=>r.presentation.tier==="LIKELY_MATCH");
    const uncertain=evaluated.rows.some(r=>r.presentation.tier==="NEEDS_REVIEW");
    // Existing alerts promise verified exact matches. Seller-supported
    // candidates must not trigger that promise, even in dry-run.
    outcomes.push({huntId:hunt.huntId,status:likely?"POSSIBLE_COPY":uncertain?"REVIEW_REQUIRED":"NO_CANDIDATE_IN_PAGE",notificationEligible:false});
   }
  }catch{
   // Discard partial group outcomes and redact provider exception details.
   const ids=new Set(group.hunts.map(h=>h.huntId));
   for(let i=outcomes.length-1;i>=0;i--)if(ids.has(outcomes[i].huntId))outcomes.splice(i,1);
   outcomes.push(...group.hunts.map(h=>({huntId:h.huntId,status:"CHECK_UNAVAILABLE",notificationEligible:false})));
  }
 }
 return {status:"DRY_RUN",requests,skipped:plan.skipped,outcomes};
}
