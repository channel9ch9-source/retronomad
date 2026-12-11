// Rebuild review candidates from original pinned bytes, never a caller-supplied
// manifest. Explicit decisions are inputs, not generated approvals.
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {SOURCE,verifySource} from "./psxpal-source-audit-core.mjs";
import {readPinnedDataset} from "./psxpal-staging-core.mjs";
import {reconcilePsxPal} from "./psxpal-join-reconciliation.mjs";
import {reviewPsxPalEditions} from "./psxpal-edition-review.mjs";
import {candidateDigest,prepareReviewedPsxPalReferences} from "./psxpal-reference-approval.mjs";
const [mode,csv,out,approval]=process.argv.slice(2);
if(!["packet","prepare"].includes(mode)||!csv||!out||(mode==="prepare"?!approval:approval!==undefined))throw Error("Usage: node scripts/prepare-psxpal-reviewed-import.mjs packet <pinned CSV> <new output directory> OR prepare <pinned CSV> <new output directory> <review JSON>");
const root=new URL("../",import.meta.url);
const bytes=await readFile(csv),rows=verifySource(bytes),other=await readPinnedDataset(bytes);
if(rows.length!==other.length||rows.some((r,i)=>Object.keys(r).some(k=>r[k]!==other[i][k])))throw Error("CSV parser disagreement");
const catalogue=JSON.parse(await readFile(new URL("catalogue/base-catalogue.json",root),"utf8"));
const aliases=JSON.parse(await readFile(new URL("catalogue/search-aliases.json",root),"utf8"));
const index=buildCatalogueSearchIndex(catalogue,aliases.aliases||{},aliases.suppressAliases||{});
const resolver=createCatalogueIdentityResolver(index);
const base=reconcilePsxPal(rows,catalogue,index),extra=reviewPsxPalEditions(rows,catalogue,index);
if(extra.counts.baselineNotPreserved!==0)throw Error("baseline not preserved");
const candidates=[...base.agreed,...extra.additional].sort((a,b)=>a.sourceRecord-b.sourceRecord);
if(new Set(candidates.map(c=>c.sourceRecord)).size!==candidates.length||new Set(candidates.map(c=>c.identifiers[0].value.padStart(14,"0"))).size!==candidates.length)throw Error("duplicate staged records");
const manifestHash=createHash("sha256").update(JSON.stringify(candidates.map(candidateDigest))).digest("hex");
const packet={source:SOURCE,manifestHash,status:"REVIEW_REQUIRED_NOT_APPROVED",scope:"PACKAGING_GTIN_AND_RELEASE_DESCRIPTORS_ONLY",counts:{candidates:candidates.length,games:new Set(candidates.map(c=>c.catalogueId)).size,approved:0},rights:null,rows:candidates.map(c=>({sourceRecord:c.sourceRecord,sourceUrl:c.sourceUrl,sourceTitle:c.sourceTitle,sourceAltTitle:c.sourceAltTitle,catalogueId:c.catalogueId,title:c.title,edition:c.edition,countries:c.countries,gtin:c.identifiers[0].value,digest:candidateDigest(c),decision:"PENDING",reviewedBy:null,reviewedAt:null,evidenceNote:null}))};
let output;
if(mode==="packet"){
 output={"review-packet.json":packet};
}else{
 const review=JSON.parse(await readFile(approval,"utf8"));
 if(review.manifestHash!==manifestHash)throw Error("stale candidate manifest");
 const existing=JSON.parse(await readFile(new URL("catalogue/physical-release-references.json",root),"utf8"));
 const prepared=prepareReviewedPsxPalReferences(candidates,review,{resolveGame:t=>resolver.resolveTarget(t),existing});
 output={"proposed-physical-release-references.json":prepared.document,"review-provenance.json":{manifestHash,sourceRightsReview:prepared.sourceRightsReview,approvedRowReviews:prepared.approvedRowReviews,attribution:prepared.attribution,approvedCount:prepared.approvedCount}};
}
await mkdir(resolve(out),{recursive:false});
for(const [name,value] of Object.entries(output))await writeFile(join(resolve(out),name),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({mode,manifestHash,candidates:packet.counts.candidates,games:packet.counts.games,approved:mode==="packet"?0:output["review-provenance.json"].approvedCount},null,2));
