import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PRIVATE_HUNT_CONSENT_PATH,handlePrivateHuntConsent} from "../backend/private-hunt-consent.js";
const origin="https://grailraven.com",env={HUNT_REVIEW_PRIVATE_ENABLED:"true",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",PUBLIC_BRAND_DOMAIN:"grailraven.com",DB:{}};
const req=(body,extra={})=>new Request(origin+PRIVATE_HUNT_CONSENT_PATH,{method:"POST",headers:{origin,"content-type":"application/json","x-grailraven-preview":"1",...extra},body:JSON.stringify(body)});
test("private consent fails closed before database access and rejects unbounded or spoofed input",async()=>{
 let calls=0;const options={loadSession:async()=>({emailNorm:"owner@example.com",userId:"owner"}),storeFactory:()=>{calls++;return {};}};
 assert.equal((await handlePrivateHuntConsent(req({action:"read",huntId:"x"}),{...env,HUNT_REVIEW_PRIVATE_ENABLED:"false"},options)).status,404);
 assert.equal((await handlePrivateHuntConsent(req({action:"read",huntId:"x"},{origin:"https://other.invalid"}),env,options)).status,404);
 assert.equal((await handlePrivateHuntConsent(req({action:"set",huntId:"x",ownerId:"other",optedIn:true}),env,options)).status,400);
 assert.equal((await handlePrivateHuntConsent(req({action:"read",huntId:"x".repeat(5000)}),env,options)).status,400);
 assert.equal(calls,0);
});
test("Saved Hunts private controls require explicit opt-in, capability and current synced revision",async()=>{
 const page=await readFile(new URL("../wishlist.html",import.meta.url),"utf8");
 assert.match(page,/get\("privatePreview"\)!=="1"/);
 assert.match(page,/capability\.available===true&&capability\.monitoringEnabled===false&&capability\.deliveryEnabled===false/);
 assert.match(page,/if\(!privateReviewAvailable\)return/);
 assert.match(page,/revision:h\.updatedAt,optedIn/);
 assert.match(page,/result\.revision!==h\.updatedAt/);
 assert.match(page,/Withdraw possible-copy alert consent/);
 assert.match(page,/No automatic checks or emails are running/);
 assert.match(page,/button\.addEventListener\("click",\(\)=>set\(!result\.optedIn\)\)/);
});

test("manual dry run stays behind an independent flag and rejects injected request options",async()=>{
 let invoked=0;
 const options={loadSession:async()=>({emailNorm:"owner@example.com",userId:"owner"}),storeFactory:()=>({}),loadCatalogue:async()=>{invoked++;return {};},clientFactory:()=>({}),runDryRun:async()=>({status:"DRY_RUN",requests:0,outcomes:[]})};
 const configured={...env,HUNT_REVIEW_DRY_RUN_ENABLED:"true",EBAY_PRODUCTION_CLIENT_ID:"fixture",EBAY_PRODUCTION_CLIENT_SECRET:"fixture",ASSETS:{}};
 assert.equal((await handlePrivateHuntConsent(req({action:"dry-run"}),env,options)).status,404);
 assert.equal((await handlePrivateHuntConsent(req({action:"dry-run",huntId:"other"}),configured,options)).status,400);
 assert.equal(invoked,0);
 assert.equal((await handlePrivateHuntConsent(req({action:"dry-run"}),configured,options)).status,200);
 assert.equal(invoked,1);
 let count=0;
 assert.equal((await handlePrivateHuntConsent(req({action:"dry-run"}),configured,{...options,loadSession:async()=>++count===1?{emailNorm:"owner@example.com",userId:"owner"}:null})).status,404);
});
test("monitoring browser preview requires explicit click and displays only transient first-party hunt outcomes",async()=>{
 const page=await readFile(new URL("../wishlist.html",import.meta.url),"utf8");
 assert.match(page,/if\(capability\.dryRunAvailable===true\)addPrivateDryRunPanel\(\)/);
 assert.equal((page.match(/reviewConsentRequest\(\{action:"dry-run"\}\)/g)||[]).length,1);
 assert.match(page,/button\.addEventListener\("click",async\(\)=>\{\s*button\.disabled=true;result\.textContent="Checking eligible Saved Hunts…"/);
 assert.match(page,/No emails sent/);
});

test("test email requires separate flag and cannot accept arbitrary recipients or trigger scheduled delivery",async()=>{
 let deliveries=0;
 const body={action:"test-email",huntId:"hunt",revision:"rev"};
 const config={...env,HUNT_REVIEW_EMAIL_TEST_ENABLED:"true",RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"Test <test@example.com>",NOTIFICATION_PROVIDER:"disabled"};
 const options={loadSession:async()=>({emailNorm:"owner@example.com",userId:"owner"}),storeFactory:()=>({loadConsent:async()=>({email:"owner@example.com"}),claimSend:async()=>true}),deliver:async(notice,opts)=>{deliveries++;assert.equal(notice.kind,"OWNER_SYNTHETIC_TEST");assert.equal(opts.allowSyntheticTest,true);assert.equal((await opts.loadConsent("hunt","owner")).email,"owner@example.com");return {status:"ACCEPTED",providerId:"PRIVATE_ID"};}};
 assert.equal((await handlePrivateHuntConsent(req(body),env,options)).status,404);
 assert.equal((await handlePrivateHuntConsent(req(body),{...config,NOTIFICATION_PROVIDER:"enabled"},options)).status,404);
 assert.equal((await handlePrivateHuntConsent(req({...body,recipient:"other@example.com"}),config,options)).status,400);
 assert.equal(deliveries,0);
 const response=await handlePrivateHuntConsent(req(body),config,options);assert.deepEqual(await response.json(),{status:"ACCEPTED"});assert.equal(deliveries,1);
});

test("recurring preview controls are distinct from the synthetic email and require explicit confirmation",async()=>{
 const page=await readFile(new URL("../wishlist.html",import.meta.url),"utf8");
 assert.match(page,/recurringTrialAvailable===true/);
 assert.match(page,/Opt in to 24-hour recurring trial/);
 assert.match(page,/policyVersion:"possible-copy-review-v1"/);
 assert.match(page,/if\(optedIn&&!confirm\(/);
 assert.match(page,/action:"recurring-set"/);
});
