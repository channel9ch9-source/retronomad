// Private Browse integration foundation. Not imported by the public Worker.
// Only fixed production endpoints; no persistence, raw payload logging, or seller identities.
import {Buffer} from "node:buffer";
import {classifyCandidate,matcherForDiagnostics} from "./search-engine.js";
import {applyPrivateCopyEvidence} from "./private-copy-evidence.js";
import {applyPrivateRegionEvidence,refinePrivateRegionMatch} from "./private-region-evidence.js";
import {applyPrivateReleaseReference} from "./private-release-reference.js";
import {rankEbayCandidates} from "./ebay-candidate-ranking.js";
import {applyEbayEvidenceChecks} from "./ebay-evidence-checks.js";
import {extractSellerDescriptionEvidence} from "./ebay-description-evidence.js";

const ROOT="https://api.ebay.com";
const PLATFORM={PS1:"PS1",PS2:"PS2",Dreamcast:"Dreamcast"};
const fail=(code,status)=>Object.assign(new Error(code),{code,...(status?{status}:{})});
const plain=(v,n=300)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,n):"";
const idOk=id=>typeof id==="string"&&/^v1\|\d{9,15}\|\d{1,18}$/.test(id);
function urlFor(value,kind){
  try{
    const u=new URL(value);
    if(u.protocol!=="https:"||u.username||u.password||u.port)return "";
    if(kind==="listing"){
      if(!["www.ebay.co.uk","www.ebay.com"].includes(u.hostname)||!/^\/itm\/(?:[^/]+\/)?\d{9,15}\/?$/.test(u.pathname))return "";
      u.search="";u.hash="";
    }else if(!["i.ebayimg.com","thumbs.ebaystatic.com"].includes(u.hostname))return "";
    return u.toString();
  }catch{return "";}
}
function gbp(m){
  if(m?.currency!=="GBP"||typeof m.value!=="string"||!/^\d+(?:\.\d{1,2})?$/.test(m.value))return null;
  const n=Number(m.value);return Number.isFinite(n)&&n>=0?n:null;
}
const ASPECTS=new Set(["platform","region code","game name","edition","publisher","release year","mpn","ean","upc","genre"]);
export function normalizeEbayItem(item,{includeSellerDescription=false}={}){
  if(!idOk(item?.itemId))return null;
  const canonicalUrl=urlFor(item.itemWebUrl,"listing");
  const title=plain(item.title,180);
  if(!canonicalUrl||!title||!canonicalUrl.match(/\d{9,15}\/?$/)?.[0].replace(/\/$/,"")||canonicalUrl.match(/\d{9,15}\/?$/)[0].replace(/\/$/,"")!==item.itemId.split("|")[1])return null;
  if(item.itemEndDate&&(typeof item.itemEndDate!=="string"||!Number.isFinite(Date.parse(item.itemEndDate))||Date.parse(item.itemEndDate)<=Date.now()))return null;
  // A malformed availability entry cannot establish stock. Keep other
  // listings on the page, but fail closed for this item.
  const availability=item.estimatedAvailabilities;
  if(availability!=null&&(!Array.isArray(availability)||availability.some(x=>!x||typeof x!=="object"||Array.isArray(x))||
     (availability.length&&availability.every(x=>x.estimatedAvailabilityStatus==="OUT_OF_STOCK"))))return null;
  const itemPrice=gbp(item.price);
  const fixed=Array.isArray(item.buyingOptions)&&item.buyingOptions.includes("FIXED_PRICE");
  // Country of listing or shipping does not establish disc region. Shipping
  // estimates without the buyer's postcode are not confirmed delivered totals.
  const postageEstimates=(Array.isArray(item.shippingOptions)?item.shippingOptions:[]).filter(x=>x?.shippingCostType==="FIXED").map(x=>gbp(x.shippingCost)).filter(x=>x!==null);
  const itemSpecifics=Object.create(null),languageSpecifics=Object.create(null),referenceSpecifics=Object.create(null);
  for(const aspect of (Array.isArray(item.localizedAspects)?item.localizedAspects:[]).slice(0,80)){
    const name=plain(aspect?.name,60).toLowerCase(),value=plain(aspect?.value,150);
    if(ASPECTS.has(name)&&value)itemSpecifics[name]=[...(itemSpecifics[name]||[]),value];
    // Keep explicit language fields away from the legacy flattened classifier.
    if(["packaging language","manual language","game language"].includes(name)&&value)languageSpecifics[name]=[...(languageSpecifics[name]||[]),value];
    if(["disc serial","disc serial number"].includes(name)&&value)referenceSpecifics.discSerial=[...(referenceSpecifics.discSerial||[]),value];
  }
  const images=[...new Set([item.image,...(Array.isArray(item.additionalImages)?item.additionalImages:[])].slice(0,12).map(x=>urlFor(x?.imageUrl,"image")).filter(Boolean))];
  const originDate=typeof item.itemOriginDate==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(item.itemOriginDate)&&Number.isFinite(Date.parse(item.itemOriginDate))?new Date(item.itemOriginDate).toISOString():null;
  const sellerDescriptionEvidence=includeSellerDescription?extractSellerDescriptionEvidence(item.description):"";
  return {source:"ebay",externalId:item.itemId,canonicalUrl,title,...(originDate?{itemOriginDate:originDate}:{}),currency:item.price?.currency==="GBP"?"GBP":null,
    itemPrice:fixed?itemPrice:null,postage:null,total:null,deliveredGbp:null,
    postageEstimate:postageEstimates.length?Math.min(...postageEstimates):null,
    buyingOptions:fixed?["FIXED_PRICE"]:[],conditionText:plain(item.condition,120),
    description:plain(item.shortDescription,500),...(sellerDescriptionEvidence?{sellerDescriptionEvidence}:{}),itemSpecifics,...(Object.keys(languageSpecifics).length?{languageSpecifics}:{}),...(Object.keys(referenceSpecifics).length?{referenceSpecifics}:{}),imageUrl:images[0]||"",images,
    attribution:{label:"Listing on eBay",url:canonicalUrl},
    evidenceNote:"Seller claims and marketplace metadata only; photos not independently inspected. Delivery estimate not confirmed."
  };
}
function targetInput(target){
  const game=plain(target?.game,121),platform=target?.platform;
  if(!game||game.length>120||!Object.hasOwn(PLATFORM,platform))throw fail("invalid_target");
  return {game,platform};
}
export function createEbayBrowseClient({clientId,clientSecret,ownerSearch=false,fetcher=fetch,now=Date.now}={}){
  if(typeof clientId!=="string"||!clientId.trim()||typeof clientSecret!=="string"||!clientSecret.trim())throw fail("credentials_unavailable");
  let cached=null,inflight=null;
  async function json(url,init,stage){
    let response;
    try{response=await fetcher(url,{...init,redirect:"error",signal:AbortSignal.timeout(10000)});}catch(error){throw fail(stage+(error?.name==="TimeoutError"?"_timeout":"_network"));}
    if(!response.ok)throw fail(stage+"_http",response.status);
    try{return await response.json();}catch(error){throw fail(stage+(error?.name==="TimeoutError"?"_timeout":"_json"));}
  }
  async function token(){
    if(cached&&cached.until>now())return cached.value;
    if(inflight)return inflight;
    inflight=(async()=>{
      const data=await json(ROOT+"/identity/v1/oauth2/token",{method:"POST",headers:{authorization:"Basic "+Buffer.from(clientId+":"+clientSecret).toString("base64"),"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",scope:ROOT+"/oauth/api_scope"})},"oauth");
      if(typeof data?.access_token!=="string"||!data.access_token)throw fail("oauth_invalid");
      const seconds=Number(data.expires_in);
      if(Number.isFinite(seconds)&&seconds>60)cached={value:data.access_token,until:now()+(Math.min(seconds,7200)-60)*1000};
      return data.access_token;
    })();
    try{return await inflight;}finally{inflight=null;}
  }
  async function browse(path){
    const t=await token();
    try{return await json(ROOT+"/buy/browse/v1/"+path,{headers:{authorization:"Bearer "+t,"X-EBAY-C-MARKETPLACE-ID":"EBAY_GB","Accept-Language":"en-GB",accept:"application/json"}},"browse");}
    catch(error){if(error.status===401)cached=null;throw error;}
  }
  return {
    async search(target,{limit=20,offset=0,newlyListed=false,queryVariant=null}={}){
      const {game,platform}=targetInput(target);
      if(!Number.isInteger(limit)||limit<1||limit>(ownerSearch&&!newlyListed&&queryVariant===null?100:50))throw fail("invalid_limit");
      if(!Number.isInteger(offset)||offset<0||offset%limit!==0||offset+limit>10000)throw fail("invalid_offset");
      // Only server-generated plain-token queries may use the variant path.
      if(queryVariant!==null&&(typeof queryVariant!=="string"||[...queryVariant].length>100||!/^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u.test(queryVariant)||newlyListed||offset!==0))throw fail("invalid_query_variant");
      const params=new URLSearchParams({q:queryVariant??(game+" "+PLATFORM[platform]),category_ids:"139973",limit:String(limit)});
      if(typeof newlyListed!=="boolean")throw fail("invalid_sort");
      // Browse omits shortDescription by default. EXTENDED supplies
      // additional condition/aspect text where available on the same call.
      if(ownerSearch&&!newlyListed)params.set("fieldgroups","EXTENDED");
      if(newlyListed)params.set("sort","newlyListed");
      if(offset)params.set("offset",String(offset));
      const data=await browse("item_summary/search?"+params);
      if(!Array.isArray(data?.itemSummaries)&&(data?.total!==0||data.itemSummaries!=null))throw fail("browse_invalid");
      const seen=new Set(),rows=[];
      for(const item of (data.itemSummaries||[]).slice(0,limit)){
        const row=normalizeEbayItem(item);
        // Do not treat the first part of a clipped summary as a complete claim.
        if(row&&ownerSearch&&typeof item.shortDescription==="string"&&
          (item.shortDescription.length>500||/(?:…|\.\.\.)\s*$/.test(item.shortDescription))){
          row.description="";
          row.partialSummary=true;
        }
        if(row&&!seen.has(row.externalId)){seen.add(row.externalId);rows.push(row);}
      }
      return {total:Number.isSafeInteger(data.total)&&data.total>=0?data.total:null,rows,hasMore:typeof data.next==="string"&&data.next.length>0&&offset+2*limit<=10000};
    },
    async getItem(id){
      if(!idOk(id))throw fail("invalid_item_id");
      const data=await browse("item/"+encodeURIComponent(id));
      if(data?.itemId!==id)throw fail("browse_item_mismatch");
      return normalizeEbayItem(data,{includeSellerDescription:true});
    }
  };
}
// Caller explicitly selects at most three summary IDs for additional evidence.
// No automatic detail fan-out; no scheduled hunts or public routing yet.
export async function searchEbayCandidates(target,{client,limit=20,offset=0,detailIds=[],identityResolver,privateEvidence=false,releaseReferenceIndex}={}){
  targetInput(target);
  if(!client||!Array.isArray(detailIds)||detailIds.length>3||detailIds.some(x=>!idOk(x)))throw fail("invalid_search_options");
  const selectedGame=identityResolver?.resolveTarget(target);
  if(identityResolver&&!selectedGame)throw fail("catalogue_target_unresolved");
  if(selectedGame)target={...target,game:selectedGame.title,catalogueId:selectedGame.id};
  const result=await client.search(target,{limit,offset});
  const selected=new Set(detailIds);
  const rows=[];
  for(const row of result.rows){
    if(selected.has(row.externalId)){
      const detail=await client.getItem(row.externalId);
      if(detail)rows.push(detail);
    }else rows.push(row);
  }
  const evaluator=createEbayRowEvaluator(target,{identityResolver,privateEvidence,releaseReferenceIndex});
  return {provider:"ebay",marketplace:"EBAY_GB",total:result.total,hasMore:result.hasMore===true,rows:evaluator.rank(rows.map(evaluator.evaluate))};
}

// One target per request. Keep the original matcher order separate from
// seller evidence checks so a replacement snapshot can be ranked exactly
// as it would be in a full evaluation, including ties and price preferences.
export function createEbayRowEvaluator(target,{identityResolver,privateEvidence=false,releaseReferenceIndex}={}){
  targetInput(target);
  const matcher=matcherForDiagnostics();
  function evaluate(listing){
    const base=classifyCandidate(target,listing,{identityResolver,privateEvidence});
    let row=base;
    if(privateEvidence){
      const copy=applyPrivateCopyEvidence(base,target,identityResolver);
      const refined=applyPrivateReleaseReference(target,applyPrivateRegionEvidence(target,copy),releaseReferenceIndex);
      row={...refined,match:refinePrivateRegionMatch(target,refined,matcher.evaluate(target,refined))};
    }
    const checked=applyEbayEvidenceChecks(target,row,{identityResolver});
    // Seller claims alone must never become a verified match or trigger alerts.
    const candidate=checked.match.state==="MATCH"
      ? {...checked,match:{...checked.match,state:"REVIEW",reasons:["Physical copy evidence is not independently verified."]}}
      : checked;
    return {match:base.match,candidate};
  }
  function rank(entries){
    return rankEbayCandidates(target,matcher.sortEvaluated(entries).map(entry=>entry.candidate));
  }
  return {evaluate,rank};
}
