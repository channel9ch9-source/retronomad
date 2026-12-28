// Owner-initiated bounded search comparison. No cache, persistence or alerts.
import {planPrivateExpandedQueries} from "./catalogue-query-planner.js";
import {createEbayRowEvaluator} from "./ebay-browse-provider.js";
const validId=id=>typeof id==="string"&&/^v1\|\d{9,15}\|\d{1,18}$/.test(id);
// Fixed categories from presentation checks; never count boilerplate as a blocker.
const categoryReasons={
 identity:["Exact game title is not established.","Game identity is not confirmed.","Catalogue title identity is ambiguous.","Title matches the target but its identifier points to a different game."],
 platform:["Platform wording is missing or conflicting.","Platform is not confirmed.","Seller has not explicitly identified the requested console.","Listing title or item specifics contain conflicting platform claims."],
 region:["Exact requested UK release territory is not established.","Seller region or release territory claims conflict.","Required region or compatibility is not established.","PAL/UK hardware compatibility is not confirmed.","Exact release market is not confirmed.","PAL-family release is not confirmed.","European PAL release is not confirmed.","Release evidence is not strong enough for this territory requirement.","UK package/release still requires visual confirmation.","This non-UK release still needs PAL compatibility evidence.","Shared PAL release is not yet proven to include the UK market."],
 edition:["Edition remains unclear.","Edition is not confirmed; no evidence of the original or a permitted reissue.","Edition description does not establish an eligible release.","Edition claims are conflicting or unclear."],
 completeness:["Contents are incomplete or unclear.","Completeness is not confirmed.","Completeness cannot be safely evaluated.","Copy is described as incomplete; usability requires review."],
 language:["English-friendly packaging/materials are not confirmed.","Packaging or manual language claims conflict."],
 price:["Delivered GBP price is not available, so the price ceiling cannot be checked."],
 referenceCoverage:["Catalogue title recognized; detailed physical-release reference coverage is limited."]
};
const notes=new Set(["Physical copy and seller claims are not independently verified.","Delivered price is unconfirmed.","Catalogue title recognized; detailed physical-release reference coverage is limited."]);
function blockers(row){
 const keys=new Set();
 for(const reason of row.presentation.cautions||[]){
  if(notes.has(reason))continue;
  keys.add(Object.keys(categoryReasons).find(key=>categoryReasons[key].includes(reason))||"other");
 }
 return keys;
}
function summarize(rows){
 const counts={likely:0,review:0,excluded:0,blockers:Object.fromEntries([...Object.keys(categoryReasons),"other"].map(key=>[key,0]))};
 for(const row of rows){
  if(row.presentation.tier==="LIKELY_MATCH"){counts.likely++;continue;}
  if(row.presentation.tier==="EXCLUDED"){counts.excluded++;continue;}
  counts.review++;
  const keys=blockers(row);
  if(!keys.size)keys.add("other");
  for(const key of keys)counts.blockers[key]++;
 }
 return counts;
}
// Count listings exclusive to a single completed page, regardless of query
// order. No listing IDs or search text in the breakdown. An incomplete run
// cannot tell us whether another planned query would have found a copy.
function queryCoverage(pages,rows,partial){
 const counts=pages.map(ids=>({returned:ids.size,onlyHere:partial?null:{likely:0,review:0,excluded:0}}));
 if(partial)return counts;
 for(const row of rows){
  const first=pages.findIndex(ids=>ids.has(row.externalId));
  if(first<0||pages.some((ids,i)=>i!==first&&ids.has(row.externalId)))continue;
  const tally=counts[first].onlyHere;
  if(row.presentation.tier==="LIKELY_MATCH")tally.likely++;
  else if(row.presentation.tier==="NEEDS_REVIEW")tally.review++;
  else if(row.presentation.tier==="EXCLUDED")tally.excluded++;
 }
 return counts;
}
export async function expandedPrivateDiscovery(target,{identityResolver,client,reserve,limit=20,detailLimit=2,releaseReferenceIndex}={}){
 const game=identityResolver?.resolveDiscoveryRecord?.(target);
 if(!game||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(detailLimit)||detailLimit<0||detailLimit>4)throw Error("invalid_discovery_target");
 const evaluator=createEbayRowEvaluator({...target,game:game.title,catalogueId:game.id},{identityResolver,privateEvidence:true,releaseReferenceIndex});
 const variants=planPrivateExpandedQueries(game,{identityResolver});
 if(!variants.length)return {error:"no_safe_query",status:400};
 // Baseline is the exact existing provider query; other queries come only
 // from the validated catalogue record. Preserve original result order.
 const seen=new Map(),stats={planned:variants.length,attempted:0,completed:0,firstQueryUnique:0,additionalUnique:0,duplicates:0,pagesWithMore:0,partial:false,stopReason:null};
 const pages=[];
 let originalHasMore=false;
 for(const variant of variants){
  let allowed=false;try{allowed=await reserve()===true;}catch{}
  if(!allowed){stats.stopReason="BUDGET";break;}
  stats.attempted++;
  let page;
  const pageSize=variant===null?limit:Math.min(50,limit);
  try{page=await client.search({...target,game:game.title},{limit:pageSize,offset:0,...(variant===null?{}:{queryVariant:variant})});
   if(!Array.isArray(page?.rows)||page.rows.length>pageSize||page.rows.some(row=>!validId(row?.externalId)))throw Error("invalid_provider_page");
  }catch{stats.stopReason="PROVIDER";break;}
  stats.completed++;
  pages.push(new Set(page.rows.map(row=>row.externalId)));
  if(page.hasMore===true)stats.pagesWithMore++;
  if(variant===null)originalHasMore=page.hasMore===true;
  for(const row of page.rows){
   // Do not combine claims or cherry-pick the most favourable duplicate.
   if(seen.has(row.externalId)){stats.duplicates++;continue;}
   seen.set(row.externalId,row);
   if(stats.completed===1)stats.firstQueryUnique++;else stats.additionalUnique++;
  }
 }
 stats.partial=stats.completed<stats.planned;
 if(!stats.completed)return {error:stats.stopReason==="BUDGET"?"search_budget_exhausted":"marketplace_temporarily_unavailable",status:stats.stopReason==="BUDGET"?429:503};
 // Replace each raw snapshot in place, retaining first-seen provider order.
 // Entries live only within this request. Only fresh details need a new pass.
 for(const [id,row] of seen)seen.set(id,evaluator.evaluate(row));
 const initial=evaluator.rank([...seen.values()]);
 const inspectedIds=new Set();
 const detailStats={attempted:0,retrieved:0,removedUnavailable:0,upgraded:0,stopReason:null};
 // Only inspect promising reviews, with a maximum of four additional
 // reservations. No repeated lookup per ID, no change to matching rules.
 if(!stats.partial&&typeof client.getItem==="function"){
  const resolvable=new Set(["region","edition","completeness","language"]);
  const eligible=[];
  for(const row of initial){
   if(row.presentation.tier!=="NEEDS_REVIEW"||row.classification?.conflicts?.length)continue;
   const evidence=row.presentation.evidence;
   if(!evidence.includes("Listing title names the requested game.")||!evidence.includes("Listing explicitly names the requested platform."))continue;
   const keys=blockers(row);
   if(keys.size&&[...keys].every(key=>resolvable.has(key)))eligible.push({row,count:keys.size});
  }
  // Spend scarce checks on cheaper fixed-price copies only after evidence
  // ties. Unknown prices go last within a tie. No delivered cost is inferred.
  const price=row=>row.currency==="GBP"&&Number.isFinite(row.itemPrice)&&row.itemPrice>=0?row.itemPrice:Infinity;
  eligible.sort((a,b)=>a.count-b.count||b.row.presentation.rank-a.row.presentation.rank||
   (price(a.row)-price(b.row)||0));
  for(const {row} of eligible.slice(0,detailLimit)){
   let allowed=false;try{allowed=await reserve()===true;}catch{}
   if(!allowed){detailStats.stopReason="BUDGET";break;}
   detailStats.attempted++;
   let detail;
   try{detail=await client.getItem(row.externalId);}catch(error){
    if([404,410].includes(error?.status)){seen.delete(row.externalId);detailStats.removedUnavailable++;continue;}
    detailStats.stopReason="PROVIDER";break;
   }
   if(detail===null){seen.delete(row.externalId);detailStats.removedUnavailable++;continue;}
   if(detail?.source!=="ebay"||detail.externalId!==row.externalId){detailStats.stopReason="PROVIDER";break;}
   // Use a fresh snapshot, not a merge that could hide contradictions.
   seen.set(row.externalId,evaluator.evaluate(detail));
   inspectedIds.add(row.externalId);detailStats.retrieved++;
  }
 }
 const rows=detailStats.retrieved||detailStats.removedUnavailable?evaluator.rank([...seen.values()]):initial;
 const initialReview=new Set(initial.filter(row=>row.presentation.tier==="NEEDS_REVIEW").map(row=>row.externalId));
 detailStats.upgraded=rows.filter(row=>row.presentation.tier==="LIKELY_MATCH"&&initialReview.has(row.externalId)).length;
 const queries=queryCoverage(pages,rows,stats.partial);
 // Only the original query can continue through the standard offset endpoint.
 // Never offer another request after a partial expansion or a failed detail batch.
 const nextOffset=originalHasMore&&!stats.partial&&!detailStats.stopReason?limit:null;
 const unavailableIds=nextOffset&&detailStats.removedUnavailable?
  initial.filter(row=>!seen.has(row.externalId)).map(row=>row.externalId):[];
 return {rows,inspectedIds,nextOffset,unavailableIds,discovery:{...stats,quality:{before:summarize(initial),after:summarize(rows),details:detailStats,queries}}};
}
