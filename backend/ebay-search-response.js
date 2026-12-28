// Shared response boundary for private preview and a future approved public route.
// No provider payload, seller profile, token, or persistent listing storage.
import {searchEbayCandidates,createEbayRowEvaluator} from "./ebay-browse-provider.js";
import {expandedPrivateDiscovery} from "./ebay-expanded-discovery.js";
export const EBAY_SEARCH_PATH="/api/marketplace/ebay/uk";
export const EBAY_DETAIL_PATH=EBAY_SEARCH_PATH+"/item";
const enums={
 releasePreference:["uk-preferred","uk-only","shared-pal","europe-pal","pal-compatible"],
 editionPreference:["original","budget-ok","any"],completeness:["cib","manual-optional","loose-ok","any"],
 condition:["any","no-major","collector"]
};
const bools=["englishRequired","excludeBundles","excludePromo"];
const keys=new Set(["catalogueId","game","platform","maxDeliveredGbp",...Object.keys(enums),...bools]);
function json(data,status=200){return Response.json(data,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"}});}
export function parseEbaySearchTarget(url){
 const params=url.searchParams;
 if([...params.keys()].some(k=>!keys.has(k)||params.getAll(k).length!==1))return null;
 const target={catalogueId:params.get("catalogueId"),game:params.get("game"),platform:params.get("platform")};
 if(!target.catalogueId||target.catalogueId.length>200||!target.game||target.game.length>120||!["PS1","PS2","Dreamcast"].includes(target.platform))return null;
 for(const [key,values] of Object.entries(enums)){
  const v=params.get(key);if(!values.includes(v))return null;target[key]=v;
 }
 for(const k of bools){const v=params.get(k);if(!["true","false"].includes(v))return null;target[k]=v==="true";}
 const max=params.get("maxDeliveredGbp");
 if(max!==null){if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(max)||Number(max)<=0)return null;target.maxDeliveredGbp=Number(max);}
 return target;
}
function publicCandidate(row,{detail=false}={}){
 return {
  fetchedAt:new Date().toISOString(),itemId:row.externalId||null,title:row.title,url:row.canonicalUrl,imageUrl:row.imageUrl,itemPrice:row.itemPrice,postageEstimate:row.postageEstimate,
  rank:row.presentation.rank,currency:row.currency,condition:row.conditionText||"",tier:row.presentation.tier,evidence:row.presentation.evidence,cautions:row.presentation.cautions,
  edition:row.classification?.edition||"",completeness:row.classification?.completeness||"",market:row.classification?.marketBucket||"",
  ...(row.presentation.photoGap?{photoGap:row.presentation.photoGap,unresolved:row.presentation.unresolved}:{}),
  ...(row.presentation.contentsOnlyReview===true?{contentsOnlyReview:true}:{}),
  ...(row.presentation.editionOnlyReview===true?{editionOnlyReview:true}:{}),
  ...(row.copyEvidence?{copyEvidence:row.copyEvidence}:{}),
  ...(row.regionEvidence?{regionEvidence:row.regionEvidence}:{}),
  ...(row.releaseReference?{releaseReference:{status:row.releaseReference.status,basis:"REFERENCE_ONLY",copyVerified:false,identifierCount:row.releaseReference.identifierCount,unrecognizedCount:row.releaseReference.unrecognizedCount,invalidCount:row.releaseReference.invalidCount,discrepancies:row.releaseReference.discrepancies.map(d=>({attribute:d.attribute,code:d.code,basis:"REFERENCE_ONLY"}))}}:{}),
  ...(detail?{gallery:(row.images||[]).slice(0,12),description:row.description||""}:{})
 };
}
export async function handleEbaySearch(request,{enabled=false,identityResolver,client,reserve,limit=20,detailLimit=2,allowExpanded=false,releaseReferenceIndex}={}){
 if(!enabled)return json({error:"marketplace_not_available"},503);
 const url=new URL(request.url);
 const detail=url.pathname===EBAY_DETAIL_PATH;
 if(request.method!=="GET"||(!detail&&url.pathname!==EBAY_SEARCH_PATH))return json({error:"method_not_allowed"},405);
 let itemId=null,offset=0,expanded=false;
 if(url.searchParams.has("discovery")){
  if(!allowExpanded||detail||url.searchParams.has("offset")||url.searchParams.getAll("discovery").length!==1||url.searchParams.get("discovery")!=="expanded")return json({error:"invalid_discovery_mode"},400);
  expanded=true;url.searchParams.delete("discovery");
 }
 if(!detail&&url.searchParams.has("offset")){
  const value=url.searchParams.get("offset");
  if(url.searchParams.getAll("offset").length!==1||!/^\d{1,4}$/.test(value)||Number(value)%limit!==0||Number(value)>=5*limit)return json({error:"invalid_offset"},400);
  offset=Number(value);url.searchParams.delete("offset");
 }
 if(detail){
  itemId=url.searchParams.get("itemId");
  if(url.searchParams.getAll("itemId").length!==1||!/^v1\|\d{9,15}\|\d{1,18}$/.test(itemId||""))return json({error:"invalid_item_id"},400);
  url.searchParams.delete("itemId");
 }
 // The optional index is server-injected only for the private path.
 const privateIndex=allowExpanded?releaseReferenceIndex:undefined;
 const target=parseEbaySearchTarget(url);
 if(!target||!identityResolver?.resolveTarget(target))return json({error:"invalid_target"},400);
 if(typeof reserve!=="function"||!client||(detail&&typeof client.getItem!=="function"))return json({error:"marketplace_not_available"},503);
 try{
  if(expanded){
   const result=await expandedPrivateDiscovery(target,{identityResolver,client,reserve,limit,detailLimit,releaseReferenceIndex:privateIndex});
   if(result.error)return json({error:result.error},result.status);
   return json({provider:"eBay",marketplace:"EBAY_GB",fetchedAt:new Date().toISOString(),nextOffset:result.nextOffset,
    ...(result.unavailableIds.length?{unavailableIds:result.unavailableIds}:{}),discovery:result.discovery,candidates:result.rows.map(row=>{
    // Only return the existing display fields for successful visible checks.
    // Never accept a provider flag as proof that we inspected a summary.
    if(row.presentation.tier==="EXCLUDED"||!result.inspectedIds.has(row.externalId))return publicCandidate(row);
    return {...publicCandidate(row,{detail:true}),autoInspected:true};
   })});
  }
  if(!await reserve())return json({error:"search_budget_exhausted"},429);
  if(detail){
   const row=await client.getItem(itemId,target);
   if(!row||row.externalId!==itemId)return json({error:"listing_unavailable"},404);
   const result=await searchEbayCandidates(target,{client:{search:async()=>({total:1,rows:[row]})},identityResolver,limit:1,privateEvidence:allowExpanded,releaseReferenceIndex:privateIndex});
   return json({provider:"eBay",marketplace:"EBAY_GB",fetchedAt:new Date().toISOString(),candidate:publicCandidate(result.rows[0],{detail:true})});
  }
  // Standard owner searches can compare scopes on the same first page. Re-run
  // the real matcher on the normalized inputs without a second provider request.
  const compare=allowExpanded&&offset===0;
  let page;
  const source=compare?{search:async(...args)=>(page=await client.search(...args))}:client;
  const result=await searchEbayCandidates(target,{client:source,identityResolver,limit,offset,privateEvidence:allowExpanded,releaseReferenceIndex:privateIndex});
  const candidates=result.rows.map(row=>publicCandidate(row));
  if(compare&&page.rows.every(r=>r.externalId)&&new Set(page.rows.map(r=>r.externalId)).size===page.rows.length){
   const game=identityResolver.resolveTarget(target);
   const broad=target.editionPreference==="any";
   const alternate=createEbayRowEvaluator({...target,game:game.title,catalogueId:game.id,editionPreference:broad?"budget-ok":"any"},
    {identityResolver,privateEvidence:true,releaseReferenceIndex:privateIndex});
   const byId=new Map(page.rows.map(row=>[row.externalId,row]));
   for(const c of candidates){
    const [alt]=alternate.rank([alternate.evaluate(byId.get(c.itemId))]);
    const {tier,rank,evidence,cautions}=alt.presentation;
    c[broad?"strictEdition":"anyEdition"]={tier,rank,evidence,cautions,
     ...(alt.presentation.contentsOnlyReview?{contentsOnlyReview:true}:{}),
     ...(alt.presentation.editionOnlyReview?{editionOnlyReview:true}:{}),
     ...(alt.presentation.photoGap?{photoGap:alt.presentation.photoGap,unresolved:alt.presentation.unresolved}:{})};
   }
  }
  return json({provider:"eBay",marketplace:"EBAY_GB",fetchedAt:new Date().toISOString(),...(compare?{summaryCount:page.rows.filter(r=>r.description).length}:{}),nextOffset:result.hasMore&&offset+limit<5*limit?offset+limit:null,candidates});
 }catch(error){
  if(detail&&[404,410].includes(error?.status))return json({error:"listing_unavailable"},404);
  return json({error:"marketplace_temporarily_unavailable"},503);
 }
}
