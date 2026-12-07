// Designated-owner-only pilot; every runtime switch is false by default.
import {normalizeEmail,validEmail} from "./auth-core.js";
import {loadPrivateCatalogue} from "./ebay-private-worker.js";
import {createEbayBrowseClient} from "./ebay-browse-provider.js";
import {runRestrictedOwnerNoticeTrial} from "./ebay-restricted-owner-notice-trial.js";
export function ownerTrialConfig(env,now=new Date()){
 const owner=normalizeEmail(env.EBAY_PRIVATE_OWNER_EMAIL),domain=String(env.PUBLIC_BRAND_DOMAIN||"");
 const controls=env.HUNT_REVIEW_PRIVATE_ENABLED==="true"&&env.HUNT_REVIEW_RECURRING_PREVIEW_ENABLED==="true"&&validEmail(owner)&&Boolean(env.DB)&&/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)&&env.MARKETPLACE_PROVIDER==="disabled"&&env.NOTIFICATION_PROVIDER==="disabled";
 const end=Date.parse(env.HUNT_REVIEW_TRIAL_UNTIL||"");
 const withinTrial=Number.isFinite(end)&&end>now.getTime()&&end-now.getTime()<=86400000;
 const monitoring=controls&&withinTrial&&env.HUNT_REVIEW_RECURRING_TRIAL_ENABLED==="true"&&Boolean(env.EBAY_PRODUCTION_CLIENT_ID&&env.EBAY_PRODUCTION_CLIENT_SECRET&&env.ASSETS);
 const delivery=monitoring&&env.HUNT_REVIEW_RECURRING_EMAIL_ENABLED==="true"&&Boolean(env.RESEND_API_KEY&&env.AUTH_EMAIL_FROM);
 return {owner,domain,controls:Boolean(controls),monitoring:Boolean(monitoring),delivery:Boolean(delivery)};
}
export async function runOwnerTrialCron(env,{now=()=>new Date(),loadCatalogue=loadPrivateCatalogue,clientFactory=createEbayBrowseClient,runTrial=runRestrictedOwnerNoticeTrial,fetcher=fetch}={}){
 const config=ownerTrialConfig(env,now());
 if(!config.monitoring)return {status:"DISABLED",requests:0,accepted:0};
 const row=await env.DB.prepare("SELECT id FROM users WHERE email_norm=?").bind(config.owner).first();
 if(!row?.id)return {status:"NO_OWNER",requests:0,accepted:0};
 const identityResolver=await loadCatalogue(env,"https://"+config.domain);
 if(!ownerTrialConfig(env,now()).monitoring)return {status:"DISABLED",requests:0,accepted:0};
 const client=clientFactory({clientId:env.EBAY_PRODUCTION_CLIENT_ID,clientSecret:env.EBAY_PRODUCTION_CLIENT_SECRET});
 return runTrial(env.DB,row.id,{enabled:true,deliveryEnabled:config.delivery,identityResolver,client,fetcher,apiKey:env.RESEND_API_KEY,from:env.AUTH_EMAIL_FROM,expectedOwnerEmail:config.owner,trialUntil:env.HUNT_REVIEW_TRIAL_UNTIL,now});
}
