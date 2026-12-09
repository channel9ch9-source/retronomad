import test from "node:test";
import assert from "node:assert/strict";
import {ownerTrialConfig,ownerTrialDiagnostics,runOwnerTrialCron} from "../backend/ebay-owner-trial-worker.js";
const stamp=new Date("2026-12-07T20:00:00Z");
const env={HUNT_REVIEW_PRIVATE_ENABLED:"true",HUNT_REVIEW_RECURRING_PREVIEW_ENABLED:"true",HUNT_REVIEW_RECURRING_TRIAL_ENABLED:"true",HUNT_REVIEW_RECURRING_EMAIL_ENABLED:"true",HUNT_REVIEW_TRIAL_UNTIL:"2026-12-07T21:00:00Z",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",PUBLIC_BRAND_DOMAIN:"grailraven.com",MARKETPLACE_PROVIDER:"disabled",NOTIFICATION_PROVIDER:"disabled",EBAY_PRODUCTION_CLIENT_ID:"fixture",EBAY_PRODUCTION_CLIENT_SECRET:"fixture",ASSETS:{},RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"Test <test@example.com>",DB:{}};
test("cron requires independent flags, bounded expiry, configured owner and disabled legacy providers",async()=>{
 let calls=0;const options={now:()=>stamp,loadCatalogue:async()=>{calls++;return {};},clientFactory:()=>({}),runTrial:async()=>{calls++;}};
 for(const patch of [{HUNT_REVIEW_PRIVATE_ENABLED:"false"},{HUNT_REVIEW_RECURRING_PREVIEW_ENABLED:"false"},{HUNT_REVIEW_RECURRING_TRIAL_ENABLED:"false"},{HUNT_REVIEW_TRIAL_UNTIL:""},{HUNT_REVIEW_TRIAL_UNTIL:"2026-12-09T20:00:00Z"},{HUNT_REVIEW_TRIAL_UNTIL:stamp.toISOString()},{MARKETPLACE_PROVIDER:"enabled"},{NOTIFICATION_PROVIDER:"enabled"},{EBAY_PRIVATE_OWNER_EMAIL:""}]){
  assert.equal((await runOwnerTrialCron({...env,...patch},options)).status,"DISABLED");
 }
 assert.equal(calls,0);assert.equal(ownerTrialConfig(env,stamp).delivery,true);
 assert.equal(ownerTrialConfig({...env,HUNT_REVIEW_RECURRING_EMAIL_ENABLED:"false"},stamp).delivery,false);
});
test("cron derives designated owner from database and passes separate delivery gate",async()=>{
 let calls=0;
 const db={prepare(q){assert.match(q,/WHERE email_norm/);return {bind(email){assert.equal(email,"owner@example.com");return {first:async()=>({id:"owner"})};}};}};
 const result=await runOwnerTrialCron({...env,DB:db,HUNT_REVIEW_RECURRING_EMAIL_ENABLED:"false"},{now:()=>stamp,loadCatalogue:async()=>({}),clientFactory:()=>({}),runTrial:async(d,id,o)=>{calls++;assert.equal(d,db);assert.equal(id,"owner");assert.equal(o.deliveryEnabled,false);assert.equal(o.expectedOwnerEmail,"owner@example.com");assert.equal(o.trialUntil,env.HUNT_REVIEW_TRIAL_UNTIL);return {status:"FIXTURE"};}});
 assert.equal(result.status,"FIXTURE");assert.equal(calls,1);
});

test("scheduler diagnostics identify disabled gates without exposing raw configuration",()=>{
 assert.deepEqual(ownerTrialDiagnostics(env,stamp),{monitoring:true,delivery:true,blocked:[],deliveryBlocked:[]});
 const cases=[
 [{HUNT_REVIEW_PRIVATE_ENABLED:"false"},"PRIVATE_DISABLED"],
 [{HUNT_REVIEW_RECURRING_PREVIEW_ENABLED:"false"},"PREVIEW_DISABLED"],
 [{EBAY_PRIVATE_OWNER_EMAIL:"invalid-sensitive-value"},"OWNER_NOT_CONFIGURED"],
 [{DB:null},"DATABASE_NOT_CONFIGURED"],
 [{PUBLIC_BRAND_DOMAIN:"invalid-sensitive-value"},"DOMAIN_NOT_CONFIGURED"],
 [{MARKETPLACE_PROVIDER:"enabled"},"LEGACY_PROVIDER_NOT_DISABLED"],
 [{HUNT_REVIEW_RECURRING_TRIAL_ENABLED:"false"},"TRIAL_DISABLED"],
 [{HUNT_REVIEW_TRIAL_UNTIL:"invalid-sensitive-value"},"DEADLINE_INVALID"],
 [{HUNT_REVIEW_TRIAL_UNTIL:stamp.toISOString()},"DEADLINE_EXPIRED"],
 [{HUNT_REVIEW_TRIAL_UNTIL:"2026-12-09T20:00:00Z"},"DEADLINE_TOO_FAR"],
 [{EBAY_PRODUCTION_CLIENT_SECRET:""},"EBAY_NOT_CONFIGURED"],
 [{ASSETS:null},"ASSETS_NOT_CONFIGURED"]];
 for(const [patch,reason] of cases){const d=ownerTrialDiagnostics({...env,...patch},stamp);assert.equal(d.monitoring,false);assert.equal(d.delivery,false);assert.ok(d.blocked.includes(reason));assert.ok(d.deliveryBlocked.includes("MONITORING_DISABLED"));assert.doesNotMatch(JSON.stringify(d),/invalid-sensitive-value|owner@example|fixture|grailraven.com/);}
 for(const [patch,reason] of [[{HUNT_REVIEW_RECURRING_EMAIL_ENABLED:"false"},"EMAIL_DISABLED"],[{RESEND_API_KEY:""},"EMAIL_NOT_CONFIGURED"]]){const d=ownerTrialDiagnostics({...env,...patch},stamp);assert.equal(d.monitoring,true);assert.equal(d.delivery,false);assert.deepEqual(d.blocked,[]);assert.deepEqual(d.deliveryBlocked,[reason]);}
});

test("additional detail requests default off and require explicit owner trial switch",async()=>{
 const db={prepare(){return {bind(){return {first:async()=>({id:"owner"})};}};}};
 for(const enabled of [undefined,"false","true"]){
  await runOwnerTrialCron({...env,DB:db,HUNT_REVIEW_RECURRING_DETAIL_ENABLED:enabled},{now:()=>stamp,loadCatalogue:async()=>({}),clientFactory:()=>({}),runTrial:async(d,id,o)=>{assert.equal(o.maxDetails,enabled==="true"?2:0);return {status:"FIXTURE"};}});
 }
});
