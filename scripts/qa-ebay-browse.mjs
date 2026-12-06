// Owner-only live QA. No files written, no raw payloads or credentials printed.
// Node 20+; obtain credentials locally, never pass them as command-line arguments.
import {createEbayBrowseClient,searchEbayCandidates} from "../backend/ebay-browse-provider.js";
import {readFile} from "node:fs/promises";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const targets=[
 {game:"Final Fantasy VII",platform:"PS1",releasePreference:"uk-preferred"},
 {game:"Metal Gear Solid 3: Snake Eater",platform:"PS2",releasePreference:"uk-preferred"},
 {game:"Shenmue",platform:"Dreamcast",releasePreference:"uk-preferred"}
];
let client;
try {
 const document=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
 const aliases=JSON.parse(await readFile(new URL("../catalogue/search-aliases.json",import.meta.url),"utf8"));
 const identityResolver=createCatalogueIdentityResolver(buildCatalogueSearchIndex(document,aliases.aliases||{},aliases.suppressAliases||{}));
 console.log("Local catalogue records indexed: "+identityResolver.size);
 client=createEbayBrowseClient({clientId:process.env.EBAY_PRODUCTION_CLIENT_ID,clientSecret:process.env.EBAY_PRODUCTION_CLIENT_SECRET});
 delete process.env.EBAY_PRODUCTION_CLIENT_ID;
 delete process.env.EBAY_PRODUCTION_CLIENT_SECRET;
 console.log("Private UK Browse QA — live listings; no storage or automatic alerts.");
 for(const target of targets){
   if(!identityResolver.resolveTarget(target)){console.log("Catalogue target unresolved: "+target.platform+" — "+target.game);continue;}
   // Fetch a small page; enrich the first two available rows without a second search.
   const result=await client.search(target,{limit:8});
   const chosen=result.rows.slice(0,2).map(row=>row.externalId);
   const report=await searchEbayCandidates(target,{
     client:{search:async()=>result,getItem:id=>client.getItem(id)},limit:8,detailIds:chosen,identityResolver
   });
   const counts={MATCH:0,REVIEW:0,FILTERED:0};
   const tiers={LIKELY_MATCH:0,NEEDS_REVIEW:0,EXCLUDED:0};
   for(const row of report.rows){counts[row.match.state]++;tiers[row.presentation.tier]++;}
   console.log("\n"+target.platform+" — "+target.game);
   console.log(JSON.stringify({returned:result.rows.length,evaluated:report.rows.length,...counts,...tiers,detailRequests:chosen.length}));
   // Local inspection only. Never export or share seller information or raw listing records.
   for(const row of report.rows){
     const c=row.classification;
     console.log(JSON.stringify({status:row.match.state,tier:row.presentation.tier,evidence:row.presentation.evidence,cautions:row.presentation.cautions,title:row.title,url:row.canonicalUrl,game:c.game,platform:c.platform,catalogueIdentity:c.catalogueIdentity?.status,coverage:c.catalogueIdentity?.coverage,market:c.marketBucket,edition:c.edition,completeness:c.completeness,reasons:row.match.reasons}));
   }
 }
 console.log("\nQA requests completed. Review listing photos manually before judging accuracy. No MATCH is expected from seller claims alone.");
}catch(error){
 console.error("QA failed:",typeof error?.code==="string"&&/^[a-z_]+$/.test(error.code)?error.code:"unexpected_error",Number.isInteger(error?.status)?error.status:"");
 process.exitCode=1;
}finally{
 delete process.env.EBAY_PRODUCTION_CLIENT_ID;
 delete process.env.EBAY_PRODUCTION_CLIENT_SECRET;
}
