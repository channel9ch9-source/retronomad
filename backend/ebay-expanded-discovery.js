// Owner-initiated bounded search comparison. No cache, persistence or alerts.
import {planCatalogueDiscovery} from "./catalogue-query-planner.js";
import {searchEbayCandidates} from "./ebay-browse-provider.js";
const validId=id=>typeof id==="string"&&/^v1\|\d{9,15}\|\d{1,18}$/.test(id);
export async function expandedPrivateDiscovery(target,{identityResolver,client,reserve,limit=20}={}){
 const game=identityResolver?.resolveDiscoveryRecord?.(target);
 if(!game||!Number.isInteger(limit)||limit<1||limit>20)throw Error("invalid_discovery_target");
 const plan=planCatalogueDiscovery(game,{identityResolver,maxQueries:4});
 if(!plan.queries.length)return {error:"no_safe_query",status:400};
 // Baseline is the exact existing provider query; other queries come only
 // from the validated catalogue record. Preserve original result order.
 const variants=[null,...plan.queries.filter(q=>q.reason!=="canonical").map(q=>q.query)].slice(0,4);
 const seen=new Map(),stats={planned:variants.length,attempted:0,completed:0,firstQueryUnique:0,additionalUnique:0,duplicates:0,pagesWithMore:0,partial:false,stopReason:null};
 for(const variant of variants){
  let allowed=false;try{allowed=await reserve()===true;}catch{}
  if(!allowed){stats.stopReason="BUDGET";break;}
  stats.attempted++;
  let page;
  try{page=await client.search({...target,game:game.title},{limit,offset:0,...(variant===null?{}:{queryVariant:variant})});
   if(!Array.isArray(page?.rows)||page.rows.length>limit||page.rows.some(row=>!validId(row?.externalId)))throw Error("invalid_provider_page");
  }catch{stats.stopReason="PROVIDER";break;}
  stats.completed++;
  if(page.hasMore===true)stats.pagesWithMore++;
  for(const row of page.rows){
   // Do not combine claims or cherry-pick the most favourable duplicate.
   if(seen.has(row.externalId)){stats.duplicates++;continue;}
   seen.set(row.externalId,row);
   if(stats.completed===1)stats.firstQueryUnique++;else stats.additionalUnique++;
  }
 }
 stats.partial=stats.completed<stats.planned;
 if(!stats.completed)return {error:stats.stopReason==="BUDGET"?"search_budget_exhausted":"marketplace_temporarily_unavailable",status:stats.stopReason==="BUDGET"?429:503};
 const result=await searchEbayCandidates(target,{identityResolver,limit,client:{search:async()=>({rows:[...seen.values()],total:seen.size,hasMore:false})}});
 return {rows:result.rows,discovery:stats};
}
