// Deployment profiles only. Never grant hunt consent or access credentials.
export function buildOwnerTrialDeploymentVars(profile="disabled",now=new Date()){
 const pilot=profile==="owner-search-test-psxpal";
 if(!pilot&&!["disabled","owner-notification-test","owner-search-test"].includes(profile))throw Error("invalid_deployment_profile");
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error("invalid_deployment_time");
 const active=profile==="owner-notification-test";
 const flag=active?"true":"false";
 return {
  EBAY_PRIVATE_SEARCH_ENABLED:profile==="owner-search-test"||pilot?"true":"false",
  PSXPAL_PRIVATE_PILOT_ENABLED:pilot?"true":"false",
  HUNT_REVIEW_PRIVATE_ENABLED:flag,
  HUNT_REVIEW_DRY_RUN_ENABLED:"false",
  HUNT_REVIEW_EMAIL_TEST_ENABLED:"false",
  HUNT_REVIEW_RECURRING_PREVIEW_ENABLED:flag,
  HUNT_REVIEW_RECURRING_TRIAL_ENABLED:flag,
  HUNT_REVIEW_RECURRING_EMAIL_ENABLED:flag,
  HUNT_REVIEW_RECURRING_DETAIL_ENABLED:flag,
  // Keep one hour of margin below the runtime's 24h maximum.
  HUNT_REVIEW_TRIAL_UNTIL:active?new Date(now.getTime()+23*3600000).toISOString():""
 };
}
