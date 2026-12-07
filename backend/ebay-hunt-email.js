// Prepared transactional email transport; not wired to live monitoring.
// Only our own account/consent metadata is used. No listing titles, item IDs,
// seller data, URLs, images, prices, counts or provider payloads enter email.
import {validEmail} from "./auth-core.js";
const safeId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
const blocked=reason=>({status:"BLOCKED",reason});
export async function deliverHuntReviewNotice(notice,{enabled=false,apiKey,from,loadConsent,claimSend,fetcher=fetch,now=new Date(),allowSyntheticTest=false}={}){
 if(enabled!==true)return blocked("delivery_disabled");
 if(!apiKey||!from||typeof loadConsent!=="function"||typeof claimSend!=="function")return blocked("delivery_not_configured");
 const synthetic=notice?.kind==="OWNER_SYNTHETIC_TEST"&&allowSyntheticTest===true;
 if(!notice||!safeId(notice.id)||!safeId(notice.huntId)||!safeId(notice.ownerId)||(!synthetic&&notice.kind!=="POSSIBLE_COPY_REVIEW")||notice.notificationEligible!==true)return blocked("invalid_notice");
 const created=Date.parse(notice.createdAt);
 const age=now.getTime()-created;
 if(!Number.isFinite(age)||age<0||age>300000)return blocked("notice_expired");
 try{
  const consent=await loadConsent(notice.huntId,notice.ownerId);
  if(!consent||consent.ownerId!==notice.ownerId||consent.huntId!==notice.huntId||consent.active!==true||consent.reviewAlertOptIn!==true||consent.revision!==notice.huntRevision||!validEmail(consent.email))return blocked("consent_unavailable");
  // Future durable claim must atomically check current revision/consent,
  // reserve per-owner capacity and dedupe a notice. Never claim again on
  // uncertain delivery without reconciling it; fail closed by default.
  if(await claimSend({noticeId:notice.id,huntId:notice.huntId,ownerId:notice.ownerId,huntRevision:notice.huntRevision})!==true)return blocked("send_not_reserved");
  // Narrow the opt-out race: re-read immediately after the atomic claim.
  // A reservation is intentionally consumed even if consent was withdrawn.
  // An external request already in flight cannot be recalled.
  const current=await loadConsent(notice.huntId,notice.ownerId);
  if(!current||current.ownerId!==notice.ownerId||current.huntId!==notice.huntId||current.active!==true||current.reviewAlertOptIn!==true||current.revision!==notice.huntRevision||current.email!==consent.email||!validEmail(current.email))return blocked("consent_changed_after_claim");
  const payload={from,to:[current.email],subject:"GrailRaven — review your Saved Hunt",text:"A recent check found a possible copy for one of your Saved Hunts. This is not a verified match or a guarantee that an item remains available.\n\nSign in to review current results: https://grailraven.com/wishlist\n\nYou can change or turn off Saved Hunt notifications on that page."};
  if(synthetic){
   payload.subject="GrailRaven — TEST notification";
   payload.text="This is a manually requested GrailRaven owner test email. No marketplace match was detected or claimed, and no automatic monitoring is running.\n\nManage your Saved Hunts: https://grailraven.com/wishlist";
  }
  const response=await fetcher("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),headers:{"content-type":"application/json",authorization:"Bearer "+apiKey,"Idempotency-Key":"grailraven-hunt-review/"+notice.id},body:JSON.stringify(payload)});
  if(!response.ok)return {status:"DELIVERY_UNCONFIRMED",reason:"provider_rejected",httpStatus:response.status};
  const body=await response.json();
  if(typeof body?.id!=="string"||!body.id)return {status:"DELIVERY_UNCONFIRMED",reason:"provider_response_invalid"};
  return {status:"ACCEPTED"};
 }catch{return {status:"DELIVERY_UNCONFIRMED",reason:"delivery_error"};}
}
