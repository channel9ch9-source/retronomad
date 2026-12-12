import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {buildOwnerTrialDeploymentVars} from "../scripts/owner-trial-deploy-profile.mjs";
import {ownerTrialConfig} from "../backend/ebay-owner-trial-worker.js";
const now=new Date("2026-12-09T17:00:00Z");
const fixture={EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",PUBLIC_BRAND_DOMAIN:"example.com",MARKETPLACE_PROVIDER:"disabled",NOTIFICATION_PROVIDER:"disabled",DB:{},ASSETS:{},EBAY_PRODUCTION_CLIENT_ID:"fixture",EBAY_PRODUCTION_CLIENT_SECRET:"fixture",RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"fixture"};
test("ordinary deployment defaults to all private flags disabled",()=>{
 const vars=buildOwnerTrialDeploymentVars(undefined,now);
 assert.ok(Object.entries(vars).every(([key,value])=>value===(key==="HUNT_REVIEW_TRIAL_UNTIL"?"":"false")));
 assert.equal(ownerTrialConfig({...fixture,...vars},now).monitoring,false);
 assert.deepEqual(vars,buildOwnerTrialDeploymentVars("disabled",now));
});
test("explicit private notification deployment enables only bounded owner trial flags",()=>{
 const vars=buildOwnerTrialDeploymentVars("owner-notification-test",now);
 assert.equal(vars.HUNT_REVIEW_TRIAL_UNTIL,"2026-12-10T16:00:00.000Z");
 for(const key of ["HUNT_REVIEW_PRIVATE_ENABLED","HUNT_REVIEW_RECURRING_PREVIEW_ENABLED","HUNT_REVIEW_RECURRING_TRIAL_ENABLED","HUNT_REVIEW_RECURRING_EMAIL_ENABLED","HUNT_REVIEW_RECURRING_DETAIL_ENABLED"])assert.equal(vars[key],"true");
 for(const key of ["EBAY_PRIVATE_SEARCH_ENABLED","HUNT_REVIEW_DRY_RUN_ENABLED","HUNT_REVIEW_EMAIL_TEST_ENABLED"])assert.equal(vars[key],"false");
 const env={...fixture,...vars};
 assert.equal(ownerTrialConfig(env,now).monitoring,true);
 assert.equal(ownerTrialConfig(env,now).delivery,true);
 assert.equal(ownerTrialConfig(env,new Date(vars.HUNT_REVIEW_TRIAL_UNTIL)).monitoring,false);
 assert.equal(ownerTrialConfig({...env,EBAY_PRIVATE_OWNER_EMAIL:""},now).monitoring,false);
 assert.equal(ownerTrialConfig({...env,RESEND_API_KEY:""},now).delivery,false);
 assert.equal(ownerTrialConfig({...env,MARKETPLACE_PROVIDER:"enabled"},now).monitoring,false);
 assert.equal(Object.hasOwn(vars,"EBAY_PRIVATE_OWNER_EMAIL"),false);
});
test("deployment profile validation fails closed",()=>{
 assert.throws(()=>buildOwnerTrialDeploymentVars("public",now),/invalid_deployment_profile/);
 assert.throws(()=>buildOwnerTrialDeploymentVars("owner-notification-test",new Date(NaN)),/invalid_deployment_time/);
});
test("manual workflow maps explicit input into config preparation and keeps default disabled",async()=>{
 const workflow=await readFile(new URL("../.github/workflows/deploy-cloudflare.yml",import.meta.url),"utf8");
 const prepare=await readFile(new URL("../scripts/prepare-cloudflare.mjs",import.meta.url),"utf8");
 assert.match(workflow,/deployment_profile:[\s\S]*?type: choice[\s\S]*?default: disabled[\s\S]*?- owner-notification-test/);
 assert.ok(workflow.includes("GRAILRAVEN_DEPLOY_PROFILE: ${{ inputs.deployment_profile }}"));
 assert.ok(prepare.includes("...buildOwnerTrialDeploymentVars(deployProfile)"));
 assert.ok(prepare.includes('MARKETPLACE_PROVIDER:"disabled"'));
 assert.ok(prepare.includes('NOTIFICATION_PROVIDER:"disabled"'));
});

test("explicit owner search profile enables only interactive owner search",()=>{
 const vars=buildOwnerTrialDeploymentVars("owner-search-test",now);
 assert.equal(vars.EBAY_PRIVATE_SEARCH_ENABLED,"true");
 for(const [k,v] of Object.entries(vars))if(k!=="EBAY_PRIVATE_SEARCH_ENABLED")assert.equal(v,k==="HUNT_REVIEW_TRIAL_UNTIL"?"":"false");
 assert.equal(ownerTrialConfig({...fixture,...vars},now).monitoring,false);
 assert.equal(ownerTrialConfig({...fixture,...vars},now).delivery,false);
});
test("workflow exposes owner search profile without changing default",async()=>{
 const workflow=await readFile(new URL("../.github/workflows/deploy-cloudflare.yml",import.meta.url),"utf8");
 assert.ok(workflow.includes("- owner-search-test"));
 assert.ok(workflow.includes("default: disabled"));
});

test("the two-reference pilot has a separate search-only profile and cannot enable notifications",async()=>{
 const {PSXPAL_PILOT_DOCUMENT}=await import("../backend/psxpal-pilot-document.js");
 assert.deepEqual(PSXPAL_PILOT_DOCUMENT.variants.map(v=>v.id),["psxpal-2026-12-row-292","psxpal-2026-12-row-329"]);
 const workflow=await readFile(new URL("../.github/workflows/deploy-cloudflare.yml",import.meta.url),"utf8");
 assert.match(workflow,/^ +[\-] owner-search-test-psxpal$/m);
 const vars=buildOwnerTrialDeploymentVars("owner-search-test-psxpal",now);
 assert.deepEqual(vars,{...buildOwnerTrialDeploymentVars("owner-search-test",now),PSXPAL_PRIVATE_PILOT_ENABLED:"true"});
 assert.equal(ownerTrialConfig({...fixture,...vars},now).delivery,false);
 assert.equal(ownerTrialConfig({...fixture,...vars},now).monitoring,false);
 for(const mode of ["disabled","owner-search-test","owner-notification-test"]){
  assert.equal(buildOwnerTrialDeploymentVars(mode,now).PSXPAL_PRIVATE_PILOT_ENABLED,"false");
 }
});
