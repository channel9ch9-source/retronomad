// Shared response boundary for private preview and a future approved public route.
// No provider payload, seller profile, token, or persistent listing storage.
import {searchEbayCandidates} from "./ebay-browse-provider.js";
export const EBAY_SEARCH_PATH="/api/marketplace/ebay/uk";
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
export async function handleEbaySearch(request,{enabled=false,identityResolver,client,reserve,limit=20}={}){
 if(!enabled)return json({error:"marketplace_not_available"},503);
 const url=new URL(request.url);
 if(request.method!=="GET"||url.pathname!==EBAY_SEARCH_PATH)return json({error:"method_not_allowed"},405);
 const target=parseEbaySearchTarget(url);
 if(!target||!identityResolver?.resolveTarget(target))return json({error:"invalid_target"},400);
 if(typeof reserve!=="function"||!client)return json({error:"marketplace_not_available"},503);
 try{
  if(!await reserve())return json({error:"search_budget_exhausted"},429);
  // Search only; details can be fetched by a separate budgeted, explicit action later.
  const result=await searchEbayCandidates(target,{client,identityResolver,limit});
  return json({provider:"eBay",marketplace:"EBAY_GB",fetchedAt:new Date().toISOString(),candidates:result.rows.map(row=>({
   title:row.title,url:row.canonicalUrl,imageUrl:row.imageUrl,itemPrice:row.itemPrice,postageEstimate:row.postageEstimate,
   currency:row.currency,condition:row.conditionText||"",tier:row.presentation.tier,evidence:row.presentation.evidence,cautions:row.presentation.cautions,
   edition:row.classification?.edition||"",completeness:row.classification?.completeness||"",market:row.classification?.marketBucket||""
  }))});
 }catch{return json({error:"marketplace_temporarily_unavailable"},503);}
}
