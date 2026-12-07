import test from "node:test";
import assert from "node:assert/strict";
import {deliverHuntReviewNotice} from "../backend/ebay-hunt-email.js";
const now=new Date("2026-12-06T22:00:00Z");
const notice={id:"notice-1",huntId:"hunt-1",ownerId:"user-1",huntRevision:"rev-1",kind:"POSSIBLE_COPY_REVIEW",notificationEligible:true,createdAt:now.toISOString(),listing:{title:"PRIVATE_LISTING",url:"PRIVATE_URL"}};
const consent={huntId:"hunt-1",ownerId:"user-1",revision:"rev-1",active:true,reviewAlertOptIn:true,email:"collector@example.com"};
test("sender is disabled by default; opt-out, changed hunt, stale notice and unreserved sends fail closed",async()=>{
 let sent=0;
 const args={enabled:true,apiKey:"test-secret",from:"GrailRaven <contact@example.com>",now,loadConsent:async()=>consent,claimSend:async()=>true,fetcher:async()=>{sent++;throw Error("unexpected");}};
 assert.equal((await deliverHuntReviewNotice(notice,{...args,enabled:false})).reason,"delivery_disabled");
 assert.equal((await deliverHuntReviewNotice({...notice,notificationEligible:false},args)).reason,"invalid_notice");
 for(const patch of [{active:false},{reviewAlertOptIn:false},{revision:"new"},{ownerId:"other"}]){
  assert.equal((await deliverHuntReviewNotice(notice,{...args,loadConsent:async()=>({...consent,...patch})})).reason,"consent_unavailable");
 }
 assert.equal((await deliverHuntReviewNotice(notice,{...args,now:new Date(now.getTime()+301000)})).reason,"notice_expired");
 assert.equal((await deliverHuntReviewNotice(notice,{...args,claimSend:async()=>false})).reason,"send_not_reserved");
 assert.equal(sent,0);
});
test("email contains only first-party messaging, fixed destination and stable idempotency key",async()=>{
 let calls=0;
 const args={enabled:true,apiKey:"test-secret",from:"GrailRaven <contact@example.com>",now,loadConsent:async()=>consent,claimSend:async()=>true,fetcher:async(url,init)=>{
  calls++;assert.equal(url,"https://api.resend.com/emails");assert.equal(init.headers["Idempotency-Key"],"grailraven-hunt-review/notice-1");
  const data=JSON.parse(init.body);assert.deepEqual(data.to,[consent.email]);assert.match(data.text,/not a verified match/);assert.match(data.text,/https:\/\/grailraven\.com\/wishlist/);assert.ok(!init.body.includes("PRIVATE_"));return Response.json({id:"test-email"});
 }};
 assert.deepEqual(await deliverHuntReviewNotice(notice,args),{status:"ACCEPTED"});assert.equal(calls,1);
 const error=await deliverHuntReviewNotice(notice,{...args,fetcher:async()=>{throw Error("PRIVATE_SECRET");}});
 assert.equal(error.status,"DELIVERY_UNCONFIRMED");assert.ok(!JSON.stringify(error).includes("PRIVATE_SECRET"));
});

test("withdrawal or account address change after reservation blocks delivery",async()=>{
 for(const change of [null,{...consent,reviewAlertOptIn:false},{...consent,email:"new@example.com"},{...consent,revision:"changed"}]){
  let loads=0,claims=0,sends=0;
  const result=await deliverHuntReviewNotice(notice,{enabled:true,apiKey:"fixture",from:"Test <test@example.com>",now,loadConsent:async()=>++loads===1?consent:change,claimSend:async()=>{claims++;return true;},fetcher:async()=>{sends++;throw Error("unexpected");}});
  assert.equal(result.reason,"consent_changed_after_claim");assert.equal(claims,1);assert.equal(sends,0);
 }
});

test("synthetic test email is independently enabled and never claims a match",async()=>{
 const sample={...notice,kind:"OWNER_SYNTHETIC_TEST"};
 let sends=0;
 const options={enabled:true,apiKey:"fixture",from:"Test <test@example.com>",now,loadConsent:async()=>consent,claimSend:async()=>true,fetcher:async(url,init)=>{
  sends++;const data=JSON.parse(init.body);assert.match(data.subject,/TEST notification/);assert.match(data.text,/No marketplace match was detected or claimed/);assert.doesNotMatch(data.text,/A recent check found/);assert.deepEqual(data.to,[consent.email]);return Response.json({id:"fixture"});
 }};
 assert.equal((await deliverHuntReviewNotice(sample,options)).reason,"invalid_notice");
 assert.equal(sends,0);
 assert.equal((await deliverHuntReviewNotice(sample,{...options,allowSyntheticTest:true})).status,"ACCEPTED");
 assert.equal(sends,1);
});
