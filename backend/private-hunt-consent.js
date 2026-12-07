// Owner-only development consent and explicitly requested dry-run API. Never sends email.
import {normalizeEmail,validEmail} from "./auth-core.js";
import {createReviewNoticeStore} from "./hunt-review-notice-store.js";
import {runOwnerHuntDryRun} from "./ebay-owner-hunt-dry-run.js";
import {loadPrivateCatalogue} from "./ebay-private-worker.js";
import {createEbayBrowseClient} from "./ebay-browse-provider.js";
export const PRIVATE_HUNT_CONSENT_PATH="/api/private/hunts/review-consent";
const response=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff","x-frame-options":"DENY","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
async function readInput(request){
 const reader=request.body?.getReader();if(!reader)throw Error("missing_body");
 let size=0,text="";const decoder=new TextDecoder("utf-8",{fatal:true});
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw Error("body_limit");text+=decoder.decode(value,{stream:true});}
 return JSON.parse(text+decoder.decode());}finally{await reader.cancel().catch(()=>{});}
}
export async function handlePrivateHuntConsent(request,env,{loadSession,storeFactory=createReviewNoticeStore,loadCatalogue=loadPrivateCatalogue,clientFactory=createEbayBrowseClient,runDryRun=runOwnerHuntDryRun}={}){
 const owner=normalizeEmail(env.EBAY_PRIVATE_OWNER_EMAIL),domain=String(env.PUBLIC_BRAND_DOMAIN||"");
 const url=new URL(request.url),origin="https://"+domain;
 if(env.HUNT_REVIEW_PRIVATE_ENABLED!=="true"||!validEmail(owner)||!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)||!env.DB||typeof loadSession!=="function"||
 url.origin!==origin||url.pathname!==PRIVATE_HUNT_CONSENT_PATH||url.search||request.method!=="POST"||
 request.headers.get("origin")!==origin||request.headers.get("x-grailraven-preview")!=="1"||
 (request.headers.get("sec-fetch-site")&&request.headers.get("sec-fetch-site")!=="same-origin"))return response({error:"not_found"},404);
 if(!/^application\/json(?:\s*;.*)?$/i.test(request.headers.get("content-type")||""))return response({error:"invalid_request"},400);
 try{
  const session=await loadSession(request,env);
  if(!session||normalizeEmail(session.emailNorm)!==owner||!session.userId)return response({error:"not_found"},404);
  let input;try{input=await readInput(request);}catch{return response({error:"invalid_request"},400);}
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["action","huntId","revision","optedIn"].includes(k)))return response({error:"invalid_request"},400);
  const dryRunAvailable=env.HUNT_REVIEW_DRY_RUN_ENABLED==="true"&&Boolean(env.EBAY_PRODUCTION_CLIENT_ID&&env.EBAY_PRODUCTION_CLIENT_SECRET&&env.ASSETS);
  const store=storeFactory(env.DB);
  if(input.action==="capability"&&Object.keys(input).length===1){
   await env.DB.prepare("SELECT opted_in FROM hunt_review_consent LIMIT 1").first();
   return response({available:true,monitoringEnabled:false,deliveryEnabled:false,dryRunAvailable});
  }
  if(input.action==="dry-run"&&Object.keys(input).length===1){
   if(!dryRunAvailable)return response({error:"not_found"},404);
   const identityResolver=await loadCatalogue(env,origin);
   const client=clientFactory({clientId:env.EBAY_PRODUCTION_CLIENT_ID,clientSecret:env.EBAY_PRODUCTION_CLIENT_SECRET});
   const result=await runDryRun(env.DB,session.userId,{enabled:true,identityResolver,client});
   // A revoked session must not receive results from an in-flight request.
   const current=await loadSession(request,env);
   if(!current||current.userId!==session.userId||normalizeEmail(current.emailNorm)!==owner)return response({error:"not_found"},404);
   return response(result);
  }
  if(typeof input.huntId!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(input.huntId))return response({error:"invalid_request"},400);
  if(input.action==="read"&&Object.keys(input).length===2){
   const state=await store.getConsentState(input.huntId,session.userId);
   return state?response(state):response({error:"hunt_unavailable"},404);
  }
  if(input.action==="set"&&typeof input.optedIn==="boolean"&&(!input.optedIn||typeof input.revision==="string")){
   const state=await store.setConsent({huntId:input.huntId,ownerId:session.userId,revision:input.revision,optedIn:input.optedIn});
   return state?response(state):response({error:"hunt_changed_or_unavailable"},409);
  }
  return response({error:"invalid_request"},400);
 }catch{return response({error:"consent_unavailable"},503);}
}
