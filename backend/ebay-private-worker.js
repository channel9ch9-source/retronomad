// Owner-only Worker bridge. No public marketplace access, listing persistence,
// cache, scheduler or notification changes. Disabled unless explicitly enabled.
import {normalizeEmail,validEmail} from "./auth-core.js";
import {createCatalogueIdentityResolver} from "./catalogue-identity.js";
import {createReleaseReferenceIndex} from "./release-reference-index.js";
import {PSXPAL_PILOT_DOCUMENT} from "./psxpal-pilot-document.js";
import {createEbayBrowseClient} from "./ebay-browse-provider.js";
import {createEbayCallBudget} from "./ebay-call-budget.js";
import {handleEbaySearch,EBAY_SEARCH_PATH,EBAY_DETAIL_PATH} from "./ebay-search-response.js";

import {grantPhotos,readPhoto} from "./owner-photos.js";
export const PRIVATE_EBAY_PHOTO_PATH="/api/private/ebay/photo";
export const PRIVATE_EBAY_SEARCH_PATH="/api/private/ebay/search";
export const PRIVATE_EBAY_DETAIL_PATH="/api/private/ebay/item";
export const PRIVATE_EBAY_CAPABILITY_PATH="/api/private/ebay/capability";
const MAX_INPUT=8192,MAX_INDEX=4*1024*1024;
const privateLimits=Object.freeze({interactiveLimit:30,monitorLimit:0});
function allowanceHeaders(snapshot,env){
 if(!snapshot)return {};
 return {
  "x-grailraven-search-remaining":String(snapshot.remaining),
  "x-grailraven-search-limit":String(snapshot.limit),
  ...(snapshot.fullAt?{"x-grailraven-search-full-at":snapshot.fullAt}:{}),
  "x-grailraven-psxpal":String(env.PSXPAL_PRIVATE_PILOT_ENABLED)==="true"?"on":"off"
 };
}
const reply=(error,status)=>Response.json({error},{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
async function boundedText(response,max){
 if(!response.body)throw Error("body_unavailable");
 const reader=response.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let size=0,text="";
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error("body_too_large");text+=decoder.decode(value,{stream:true});}
  return text+decoder.decode();
 }finally{await reader.cancel().catch(()=>{});}
}
export async function loadPrivateCatalogue(env,origin){
 if(!env.ASSETS||typeof env.ASSETS.fetch!=="function")throw Error("catalogue_unavailable");
 const response=await env.ASSETS.fetch(new Request(origin+"/catalogue-index.js"));
 if(!response.ok)throw Error("catalogue_unavailable");
 // The static build generates a fixed JSON assignment. Parse JSON only; never
 // execute JavaScript or accept an arbitrary upstream URL.
 const text=await boundedText(response,MAX_INDEX);
 const prefix="// Generated from catalogue/base-catalogue.json.\nwindow.BASE_CATALOGUE_INDEX=";
 if(!text.startsWith(prefix)||!text.trimEnd().endsWith(";"))throw Error("catalogue_invalid");
 const index=JSON.parse(text.trimEnd().slice(prefix.length,-1));
 return createCatalogueIdentityResolver(index);
}
// Deliberately opt-in and separate from general private search enablement.
export function loadPrivatePilotReference(env,identityResolver){
 if(String(env.PSXPAL_PRIVATE_PILOT_ENABLED)!=="true")return undefined;
 return createReleaseReferenceIndex(PSXPAL_PILOT_DOCUMENT,{resolveGame:t=>identityResolver.resolveTarget(t)});
}
function internalRequest(request,body){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length>16)return null;
 const url=new URL(request.url);
 const detail=url.pathname===PRIVATE_EBAY_DETAIL_PATH;
 url.pathname=detail?EBAY_DETAIL_PATH:EBAY_SEARCH_PATH;
 url.search="";
 for(const [key,value] of Object.entries(body)){
  if(typeof value!=="string"&&typeof value!=="number"&&typeof value!=="boolean")return null;
  url.searchParams.set(key,String(value));
 }
 return new Request(url,{method:"GET"});
}
// Only the authenticated owner receives a fixed stage on a failed lookup.
// Never echo exception text, provider payloads, URLs, IDs or upstream codes.
function providerFailure(error){
 const code=error?.code;
 if(code==="oauth_timeout"||code==="browse_timeout")return "TIMEOUT";
 if(code==="oauth_network"||code==="browse_network")return "NETWORK";
 if(code==="oauth_http"||code==="browse_http"){
  if(error.status===429)return "PROVIDER_LIMIT";
  if([401,403].includes(error.status))return "PROVIDER_ACCESS";
  return code==="oauth_http"?"PROVIDER_AUTH":"PROVIDER_HTTP";
 }
 if(code==="oauth_invalid"||code==="oauth_json")return "PROVIDER_AUTH";
 if(code==="browse_invalid"||code==="browse_json"||code==="browse_item_mismatch")return "PROVIDER_DATA";
 return "LOOKUP";
}

export async function handlePrivateEbaySearch(request,env,{loadSession,loadCatalogue=loadPrivateCatalogue,clientFactory=createEbayBrowseClient,budgetFactory=createEbayCallBudget}={}){
 // Keep external responses indistinguishable. Only fixed codes in private
 // operational logs; no email, cookie, URL, request body or secret values.
 const url=new URL(request.url);
 const diagnostic=url.pathname===PRIVATE_EBAY_CAPABILITY_PATH&&request.method==="POST"&&!url.search&&request.headers.get("origin")===url.origin&&request.headers.get("x-grailraven-preview")==="1";
 const note=code=>{if(diagnostic)console.log("grailraven_private_search_gate",JSON.stringify({code}));};
 const deny=code=>{note(code);return reply("not_found",404);};
 if(String(env.EBAY_PRIVATE_SEARCH_ENABLED)!=="true")return deny("SEARCH_DISABLED");
 const owner=normalizeEmail(env.EBAY_PRIVATE_OWNER_EMAIL);
 const domain=String(env.PUBLIC_BRAND_DOMAIN||"");
 if(!validEmail(owner))return deny("OWNER_NOT_CONFIGURED");
 if(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain))return deny("DOMAIN_NOT_CONFIGURED");
 if(!env.DB||typeof loadSession!=="function")return deny("AUTH_DATABASE_NOT_CONFIGURED");
 const origin="https://"+domain;
 if(url.origin!==origin||request.headers.get("origin")!==origin||request.headers.get("x-grailraven-preview")!=="1"||
   (request.headers.get("sec-fetch-site")&&request.headers.get("sec-fetch-site")!=="same-origin"))return deny("ORIGIN_OR_PREVIEW_REJECTED");
 if(![PRIVATE_EBAY_SEARCH_PATH,PRIVATE_EBAY_DETAIL_PATH,PRIVATE_EBAY_CAPABILITY_PATH,PRIVATE_EBAY_PHOTO_PATH].includes(url.pathname)||url.search||request.method!=="POST")return reply("not_found",404);
 if(!/^application\/json(?:\s*;.*)?$/i.test(request.headers.get("content-type")||""))return reply("invalid_request",400);
 try{
  const session=await loadSession(request,env);
  if(!session)return deny("SESSION_MISSING_OR_EXPIRED");
  if(normalizeEmail(session.emailNorm)!==owner)return deny("OWNER_SESSION_MISMATCH");
  if(url.pathname===PRIVATE_EBAY_PHOTO_PATH){
   try{return await readPhoto(JSON.parse(await boundedText(request,MAX_INPUT)),session);}
   catch{return reply("not_found",404);}
  }
  if(url.pathname===PRIVATE_EBAY_CAPABILITY_PATH){
   if(!env.EBAY_PRODUCTION_CLIENT_ID||!env.EBAY_PRODUCTION_CLIENT_SECRET)return deny("EBAY_CREDENTIALS_NOT_CONFIGURED");
   if(!env.ASSETS)return deny("ASSETS_NOT_CONFIGURED");
   try{if(await boundedText(request,MAX_INPUT)!=="{}"){note("CAPABILITY_BODY_INVALID");return reply("invalid_request",400);}}catch{return deny("CAPABILITY_BODY_UNREADABLE");}
   let snapshot;
   try{snapshot=await createEbayCallBudget(env.DB,privateLimits).snapshot("interactive");}catch{}
   if(!snapshot)return deny("BUDGET_DATABASE_UNAVAILABLE");
   note("AUTHORIZED");
   return new Response(null,{status:204,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY",...allowanceHeaders(snapshot,env)}});
  }
  let input;
  try{input=internalRequest(request,JSON.parse(await boundedText(request,MAX_INPUT)));}catch{return reply("invalid_request",400);}
  if(!input)return reply("invalid_request",400);
  const identityResolver=await loadCatalogue(env,origin);
  const releaseReferenceIndex=loadPrivatePilotReference(env,identityResolver);
  const provider=clientFactory({ownerSearch:true,clientId:env.EBAY_PRODUCTION_CLIENT_ID,clientSecret:env.EBAY_PRODUCTION_CLIENT_SECRET});
  // A separate low ceiling for owner-only trials. No quota bypass, and do not
  // create schema on request. Missing DB table causes reserve to fail closed.
  const budget=budgetFactory(env.DB,privateLimits);
  let stage="PROCESSING";
  const reserve=async()=>{
   stage="RESERVATION";
   const allowed=await budget.reserve("interactive");
   stage="PROCESSING";
   return allowed;
  };
  const wantsPhotos=request.headers.get("x-grailraven-photos")==="1";
  const summaries=new Map();
  const tracked=method=>async(...args)=>{
   try{
    const page=await provider[method](...args);
    if(wantsPhotos&&method==="search"&&Array.isArray(page?.rows)){
     for(const row of page.rows)if(row?.externalId&&Array.isArray(row.images)&&row.images.length>1)
      summaries.set(row.externalId,row.images);
    }
    return page;
   }
   catch(error){stage=providerFailure(error);throw error;}
  };
  const client={search:tracked("search")};
  if(typeof provider.getItem==="function")client.getItem=tracked("getItem");
  const result=await handleEbaySearch(input,{enabled:true,identityResolver,client,reserve,limit:100,detailLimit:4,allowExpanded:true,releaseReferenceIndex});
  const headers=new Headers(result.headers);
  if(result.status===503)headers.set("x-grailraven-search-failure",stage);
  const snapshot=await budget.snapshot?.("interactive");
  for(const [key,value] of Object.entries(allowanceHeaders(snapshot,env)))headers.set(key,value);
  headers.set("cache-control","private, no-store");
  headers.set("x-frame-options","DENY");
  headers.set("content-security-policy","default-src 'none'; frame-ancestors 'none'");
  if(result.ok&&wantsPhotos){
   const data=await result.json();
   try{await grantPhotos(data,session,summaries);}catch{/* Preserve text search even when images are unavailable. */}
   return Response.json(data,{headers});
  }
  return new Response(result.body,{status:result.status,headers});
 }catch{note("PRIVATE_SEARCH_UNAVAILABLE");return reply("marketplace_temporarily_unavailable",503);}
}
