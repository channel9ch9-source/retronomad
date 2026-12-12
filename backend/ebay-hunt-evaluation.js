// Private shared-check executor. No scheduler, writes, email delivery or
// persistence of listing data. Do not use the incumbent monitor's listing queue.
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
import {describeEbayCandidate} from "./ebay-candidate-ranking.js";
import {createEbayRowEvaluator,searchEbayCandidates} from "./ebay-browse-provider.js";
// Fixed categories only, never log listing text, identifiers or arbitrary reasons.
// Counts represent candidate evaluations (the same listing can serve two hunts).
const REVIEW_CATEGORIES={
 identity:["Exact game title is not established.","Game identity is not confirmed.","Catalogue title identity is ambiguous.","Title matches the target but its identifier points to a different game."],
 platform:["Platform wording is missing or conflicting.","Platform is not confirmed.","Seller has not explicitly identified the requested console.","Listing title or item specifics contain conflicting platform claims."],
 region:["Required region or compatibility is not established.","PAL/UK hardware compatibility is not confirmed.","Exact release market is not confirmed.","PAL-family release is not confirmed.","European PAL release is not confirmed.","Release evidence is not strong enough for this territory requirement.","UK package/release still requires visual confirmation.","This non-UK release still needs PAL compatibility evidence.","Shared PAL release is not yet proven to include the UK market."],
 edition:["Edition remains unclear.","Edition is not confirmed; no evidence of the original or a permitted reissue.","Edition description does not establish an eligible release."],
 completeness:["Contents are incomplete or unclear.","Completeness is not confirmed.","Completeness cannot be safely evaluated.","Copy is described as incomplete; usability requires review."],
 language:["English-friendly packaging/materials are not confirmed."],
 price:["Delivered GBP price is not available, so the price ceiling cannot be checked."],
 other:["Listing item type requires review.","Bundle status is not confirmed.","Major-damage status is not confirmed."]
};
const NON_BLOCKING_NOTES=new Set(["Physical copy and seller claims are not independently verified.","Delivered price is unconfirmed.","Catalogue title recognized; detailed physical-release reference coverage is limited."]);
function countReviewReasons(presentation,counts){
 const keys=new Set();
 for(const caution of presentation.cautions||[]){
  if(NON_BLOCKING_NOTES.has(caution))continue;
  keys.add(Object.keys(REVIEW_CATEGORIES).find(key=>REVIEW_CATEGORIES[key].includes(caution))||"other");
 }
 if(!keys.size)keys.add("other");
 for(const key of keys)counts[key]++;
}
// Only veto an existing possible copy. Use the same snapshot after detail
// selection, with no extra requests, new permissions or positive promotions.
function finalHuntDecisions(target,rows,identityResolver){
 const game=identityResolver.resolveTarget(target);
 if(!game)throw Error("catalogue_target_unresolved");
 const canonical={...target,game:game.title,catalogueId:game.id};
 const baseline=createEbayRowEvaluator(canonical,{identityResolver});
 const scoped=createEbayRowEvaluator(canonical,{identityResolver,privateEvidence:true});
 return rows.map(snapshot=>{
  const original=describeEbayCandidate(canonical,baseline.evaluate(snapshot).candidate);
  if(original.tier!=="LIKELY_MATCH")return original;
  const check=describeEbayCandidate(canonical,scoped.evaluate(snapshot).candidate);
  return check.tier==="LIKELY_MATCH"?original:check;
 });
}
export async function evaluateEbayHuntBatch(hunts,{enabled=false,identityResolver,client,reserve,now=new Date(),limit=20,maxGroups=25,maxHunts=250}={}){
 if(!enabled)return {status:"DISABLED",outcomes:[],requests:0};
 if(!client||typeof client.search!=="function"||typeof reserve!=="function"||!Number.isInteger(limit)||limit<1||limit>50)throw Error("invalid_monitor_configuration");
 const plan=planEbayHuntChecks(hunts,{identityResolver,now,maxGroups,maxHunts});
 return evaluateEbayHuntPlan(plan,{identityResolver,client,reserve,limit});
}
// Only trusted, bounded plans produced by our planner enter this executor.
export async function evaluateEbayHuntPlan(plan,{identityResolver,client,reserve,limit=20,isEligible=async()=>true,recentWindow=null,includeDiagnostics=false,maxDetails=0}={}){
 if(!identityResolver||!Array.isArray(plan?.groups)||plan.groups.length>50||!client||typeof client.search!=="function"||typeof reserve!=="function"||!Number.isInteger(limit)||limit<1||limit>50)throw Error("invalid_monitor_configuration");
 const window=recentWindow===null?null:[Date.parse(recentWindow?.start),Date.parse(recentWindow?.end)];
 if(window&&(!window.every(Number.isFinite)||window[1]<=window[0]||window[1]-window[0]>3600000))throw Error("invalid_recent_window");
 if(!Number.isInteger(maxDetails)||maxDetails<0||maxDetails>2||(maxDetails>0&&(!window||typeof client.getItem!=="function")))throw Error("invalid_detail_budget");
 const outcomes=[];let requests=0,detailAttempts=0,rateLimited=false;
 const coverage={normalizedRows:0,recentRows:0,undatedRows:0,hasMorePages:0,likelyRows:0,reviewRows:0,excludedRows:0,reviewReasons:{identity:0,platform:0,region:0,edition:0,completeness:0,language:0,price:0,other:0}};
 if(maxDetails)Object.assign(coverage,{detailRequests:0,detailRetrieved:0,detailUnavailable:0,detailBudgetBlocked:0});
 const eligible=async h=>{try{return await isEligible(h.huntId)===true;}catch{return false;}};
 const withheld=h=>({huntId:h.huntId,status:"CONSENT_CHANGED",notificationEligible:false});
 for(const original of plan.groups){
  const current=[];
  for(const h of original.hunts){if(await eligible(h))current.push(h);else outcomes.push(withheld(h));}
  if(!current.length)continue;
  const group={...original,hunts:current};
  // Do not consume another reservation after the provider throttles this batch.
  if(rateLimited){
   outcomes.push(...current.map(h=>({huntId:h.huntId,status:"CHECK_UNAVAILABLE",notificationEligible:false})));
   continue;
  }
  let allowed=false;
  try{allowed=await reserve("monitor")===true;}catch{}
  if(!allowed){
   outcomes.push(...group.hunts.map(h=>({huntId:h.huntId,status:"DEFERRED_BUDGET",notificationEligible:false})));
   continue;
  }
  // Quota reservation is asynchronous: consent/lease may have changed
  // since the first check. A reserved slot is conservatively not refunded.
  const afterReserve=[];
  for(const h of group.hunts){if(await eligible(h))afterReserve.push(h);else outcomes.push(withheld(h));}
  group.hunts=afterReserve;
  if(!group.hunts.length)continue;
  requests++;
  try{
   // Shared query does not include individual user filters. Keep the result
   // only in this group and run each hunt's actual preferences separately.
   const result=await client.search(group.query,{limit,offset:0,...(window?{newlyListed:true}:{})});
   if(!Array.isArray(result?.rows)||result.rows.length>limit)throw Error("invalid_provider_result");
   const checked=window?{...result,rows:result.rows.filter(row=>{
    const ts=Date.parse(row.itemOriginDate);
    return typeof row.itemOriginDate==="string"&&Number.isFinite(ts)&&ts>window[0]&&ts<=window[1];
   })}:result;
   const groupCoverage=includeDiagnostics?structuredClone(coverage):null;
   if(groupCoverage){groupCoverage.normalizedRows+=result.rows.length;groupCoverage.recentRows+=checked.rows.length;groupCoverage.undatedRows+=window?result.rows.filter(r=>typeof r.itemOriginDate!=="string"||!Number.isFinite(Date.parse(r.itemOriginDate))).length:0;groupCoverage.hasMorePages+=result.hasMore===true?1:0;}
   // Retrieve additional evidence only for promising fresh summaries, and
   // only when no hunt already has a likely match. Never broaden alert criteria.
   if(maxDetails>detailAttempts){
    const candidates=new Map(),previews=new Map();let alreadyLikely=false;
    for(const hunt of group.hunts){
     if(!await eligible(hunt))continue;
     // A shared summary page and identical parsed preferences need only
     // one preview. Keep every eligible hunt on the detail candidate.
     const key=JSON.stringify(hunt.target);
     if(previews.has(key)){
      for(const entry of previews.get(key))entry.hunts.push(hunt);
      continue;
     }
     const selected=[];
     previews.set(key,selected);
     const preview=await searchEbayCandidates(hunt.target,{client:{search:async()=>checked},identityResolver,limit});
     if(preview.rows.some(r=>r.presentation.tier==="LIKELY_MATCH")){alreadyLikely=true;break;}
     for(const row of preview.rows){
      // Browse details cannot confirm delivery to a buyer. A postage estimate
      // cannot clear a delivered-price ceiling. Another uncapped hunt may
      // still justify fetching this ID and all hunts keep their own filters.
      if(hunt.target.maxDeliveredGbp>0&&row.deliveredGbp==null)continue;
      if(row.presentation.tier!=="NEEDS_REVIEW"||!/^v1\|\d{9,15}\|\d{1,18}$/.test(row.externalId||"")||row.classification?.conflicts?.length)continue;
      const evidence=row.presentation.evidence||[];
      if(!evidence.includes("Listing title names the requested game.")||!evidence.includes("Listing explicitly names the requested platform."))continue;
      if(!(row.presentation.cautions||[]).some(c=>["region","edition","completeness","language"].some(k=>REVIEW_CATEGORIES[k].includes(c))))continue;
      const entry=candidates.get(row.externalId)||{id:row.externalId,rank:0,hunts:[]};
      entry.rank=Math.max(entry.rank,row.presentation.rank);entry.hunts.push(hunt);selected.push(entry);candidates.set(entry.id,entry);
     }
    }
    const stillEligible=async entry=>{for(const hunt of entry.hunts)if(await eligible(hunt))return true;return false;};
    if(!alreadyLikely)for(const entry of [...candidates.values()].sort((a,b)=>b.rank-a.rank)){
     if(detailAttempts>=maxDetails)break;
     if(!await stillEligible(entry))continue;
     let allowed=false;try{allowed=await reserve("monitor")===true;}catch{}
     if(!allowed){if(groupCoverage)groupCoverage.detailBudgetBlocked++;break;}
     if(!await stillEligible(entry))continue;
     requests++;detailAttempts++;if(groupCoverage)groupCoverage.detailRequests++;
     try{
      const detail=await client.getItem(entry.id);
      if(!await stillEligible(entry))continue;
      const ts=detail?.itemOriginDate==null?null:Date.parse(detail.itemOriginDate);
      const valid=detail?.source==="ebay"&&detail.externalId===entry.id&&(ts===null||(Number.isFinite(ts)&&ts>window[0]&&ts<=window[1]));
      if(valid){checked.rows=checked.rows.map(row=>row.externalId===entry.id?{...detail,itemOriginDate:detail.itemOriginDate??row.itemOriginDate}:row);if(groupCoverage)groupCoverage.detailRetrieved++;}
      else{checked.rows=checked.rows.filter(row=>row.externalId!==entry.id);if(groupCoverage)groupCoverage.detailUnavailable++;}
     }catch(error){
      if(groupCoverage)groupCoverage.detailUnavailable++;
      if(error?.status===429){rateLimited=true;break;}
      if([404,410].includes(error?.status)&&error?.code==="browse_http"){
       checked.rows=checked.rows.filter(row=>row.externalId!==entry.id);
      }
     }
    }
   }
   // Identical parsed filters share one evaluation of this final page.
   // Consent and outcomes remain per hunt. Never reuse across lookups.
   const pageDecisions=new Map();
   for(const hunt of group.hunts){
    if(!await eligible(hunt)){outcomes.push(withheld(hunt));continue;}
    const key=JSON.stringify(hunt.target);
    if(!pageDecisions.has(key))pageDecisions.set(key,finalHuntDecisions(hunt.target,checked.rows,identityResolver));
    const decisions=pageDecisions.get(key);
    if(groupCoverage)for(const decision of decisions){
     if(decision.tier==="LIKELY_MATCH")groupCoverage.likelyRows++;
     else if(decision.tier==="NEEDS_REVIEW"){groupCoverage.reviewRows++;countReviewReasons(decision,groupCoverage.reviewReasons);}
     else if(decision.tier==="EXCLUDED")groupCoverage.excludedRows++;
    }
    const likely=decisions.some(r=>r.tier==="LIKELY_MATCH");
    const uncertain=decisions.some(r=>r.tier==="NEEDS_REVIEW");
    // Existing alerts promise verified exact matches. Seller-supported
    // candidates must not trigger that promise, even in dry-run.
    outcomes.push({huntId:hunt.huntId,status:likely?"POSSIBLE_COPY":uncertain?"REVIEW_REQUIRED":"NO_CANDIDATE_IN_PAGE",notificationEligible:false});
   }
   if(groupCoverage)Object.assign(coverage,groupCoverage);
  }catch(error){
   if(error?.status===429)rateLimited=true;
   // Discard partial group outcomes and redact provider exception details.
   const ids=new Set(group.hunts.map(h=>h.huntId));
   for(let i=outcomes.length-1;i>=0;i--)if(ids.has(outcomes[i].huntId))outcomes.splice(i,1);
   outcomes.push(...group.hunts.map(h=>({huntId:h.huntId,status:"CHECK_UNAVAILABLE",notificationEligible:false})));
  }
 }
 return {status:"DRY_RUN",requests,skipped:plan.skipped,outcomes,...(includeDiagnostics?{coverage}:{})};
}
