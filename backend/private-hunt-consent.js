// Owner-only consent, dry-run and separately enabled synthetic email test. No scheduled delivery.
import {normalizeEmail,validEmail} from "./auth-core.js";
import {deliverHuntReviewNotice} from "./ebay-hunt-email.js";
import {createReviewNoticeStore} from "./hunt-review-notice-store.js";
import {runOwnerHuntDryRun} from "./ebay-owner-hunt-dry-run.js";
import {loadPrivateCatalogue} from "./ebay-private-worker.js";
import {createEbayBrowseClient} from "./ebay-browse-provider.js";
import {createRecurringReviewStore,RECURRING_POLICY} from "./hunt-review-recurring-store.js";
import {ownerTrialConfig} from "./ebay-owner-trial-worker.js";
export const PRIVATE_HUNT_CONSENT_PATH="/api/private/hunts/review-consent";
const response=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff","x-frame-options":"DENY","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
async function readInput(request){
 const reader=request.body?.getReader();if(!reader)throw Error("missing_body");
 let size=0,text="";const decoder=new TextDecoder("utf-8",{fatal:true});
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw Error("body_limit");text+=decoder.decode(value,{stream:true});}
 return JSON.parse(text+decoder.decode());}finally{await reader.cancel().catch(()=>{});}
}
export async function handlePrivateHuntConsent(request,env,{loadSession,storeFactory=createReviewNoticeStore,loadCatalogue=loadPrivateCatalogue,clientFactory=createEbayBrowseClient,runDryRun=runOwnerHuntDryRun,deliver=deliverHuntReviewNotice}={}){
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
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["action","huntId","revision","optedIn","policyVersion"].includes(k)))return response({error:"invalid_request"},400);
  const dryRunAvailable=env.HUNT_REVIEW_DRY_RUN_ENABLED==="true"&&Boolean(env.EBAY_PRODUCTION_CLIENT_ID&&env.EBAY_PRODUCTION_CLIENT_SECRET&&env.ASSETS);
  const emailTestAvailable=env.HUNT_REVIEW_EMAIL_TEST_ENABLED==="true"&&Boolean(env.RESEND_API_KEY&&env.AUTH_EMAIL_FROM)&&env.NOTIFICATION_PROVIDER==="disabled";
  const store=storeFactory(env.DB);
  const trial=ownerTrialConfig(env);
  if(input.action==="capability"&&Object.keys(input).length===1){
   await env.DB.prepare("SELECT opted_in FROM hunt_review_consent LIMIT 1").first();
   return response({available:true,monitoringEnabled:false,deliveryEnabled:false,dryRunAvailable,...(emailTestAvailable?{emailTestAvailable:true}:{}),...(trial.controls?{recurringTrialAvailable:true,recurringMonitoringConfigured:trial.monitoring,recurringDeliveryConfigured:trial.delivery}:{})});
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
  // Versioned owner pilot consent only; no provider call or email in this route.
  if(input.action==="recurring-read"&&Object.keys(input).length===2){
   if(!trial.controls)return response({error:"not_found"},404);
   const state=await createRecurringReviewStore(env.DB).getState({huntId:input.huntId,ownerId:session.userId});
   return state?response(state):response({error:"hunt_unavailable"},404);
  }
  if(input.action==="recurring-set"&&typeof input.optedIn==="boolean"){
   if(!trial.controls)return response({error:"not_found"},404);
   const current=await loadSession(request,env);
   if(!current||current.userId!==session.userId||normalizeEmail(current.emailNorm)!==owner)return response({error:"not_found"},404);
   const recurring=createRecurringReviewStore(env.DB);
   if(input.optedIn){
    if(Object.keys(input).length!==5||input.policyVersion!==RECURRING_POLICY||typeof input.revision!=="string")return response({error:"invalid_request"},400);
    if(!await recurring.grant({huntId:input.huntId,ownerId:session.userId,revision:input.revision,policyVersion:input.policyVersion}))return response({error:"hunt_changed_or_unavailable"},409);
   }else{
    if(Object.keys(input).length!==3)return response({error:"invalid_request"},400);
    if(!await recurring.withdraw({huntId:input.huntId,ownerId:session.userId}))return response({error:"hunt_unavailable"},404);
   }
   const state=await recurring.getState({huntId:input.huntId,ownerId:session.userId});
   return state?response(state):response({error:"hunt_unavailable"},404);
  }
  if(input.action==="test-email"&&Object.keys(input).length===3&&typeof input.revision==="string"&&input.revision.length<=100){
   if(!emailTestAvailable)return response({error:"not_found"},404);
   const notice={id:crypto.randomUUID(),huntId:input.huntId,ownerId:session.userId,huntRevision:input.revision,kind:"OWNER_SYNTHETIC_TEST",notificationEligible:true,createdAt:new Date().toISOString()};
   // Derive recipient exclusively from the authenticated owner and current DB
   // consent. Recheck session each time the sender checks consent.
   const result=await deliver(notice,{enabled:true,allowSyntheticTest:true,apiKey:env.RESEND_API_KEY,from:env.AUTH_EMAIL_FROM,loadConsent:async(huntId,ownerId)=>{
    const current=await loadSession(request,env);
    if(!current||current.userId!==session.userId||normalizeEmail(current.emailNorm)!==owner)return null;
    const consent=await store.loadConsent(huntId,ownerId);
    return consent&&normalizeEmail(consent.email)===owner?consent:null;
   },claimSend:args=>store.claimSend(args)});
   // Never return provider IDs, address, secret or upstream response.
   return response({status:["ACCEPTED","BLOCKED","DELIVERY_UNCONFIRMED"].includes(result?.status)?result.status:"DELIVERY_UNCONFIRMED"});
  }
  if(input.action==="read"&&Object.keys(input).length===2){
   const state=await store.getConsentState(input.huntId,session.userId);
   return state?response(state):response({error:"hunt_unavailable"},404);
  }
  if(input.action==="set"&&!Object.hasOwn(input,"policyVersion")&&typeof input.optedIn==="boolean"&&(!input.optedIn||typeof input.revision==="string")){
   const state=await store.setConsent({huntId:input.huntId,ownerId:session.userId,revision:input.revision,optedIn:input.optedIn});
   return state?response(state):response({error:"hunt_changed_or_unavailable"},409);
  }
  return response({error:"invalid_request"},400);
 }catch{return response({error:"consent_unavailable"},503);}
}
