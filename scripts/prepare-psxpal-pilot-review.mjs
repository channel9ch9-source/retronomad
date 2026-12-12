// Explicit documentary review recommendations, not human sign-off or deployment.
import {readFile,writeFile} from "node:fs/promises";
import {reviewedUKRows,reviewedMultiMarketRows} from "./psxpal-uk-review.mjs";
const [input,output,option,...extra]=process.argv.slice(2);
if(extra.length||option!==undefined&&!["--reviewed-uk","--reviewed-pal"].includes(option))throw Error("Unknown review option");
if(!input||!output)throw Error("Provide pinned review packet and new output review JSON");
const packet=JSON.parse(await readFile(input,"utf8"));
const scope="PACKAGING_GTIN_AND_RELEASE_DESCRIPTORS_ONLY";
const reviewer="ChatGPT (AI-assisted documentary source review)";
const recommendations=[
 {sourceUrl:"https://www.psxpaldb.com/variants/final-fantasy-vii/00869-de-platinum-multiway-jewel-three-disk-hologram-b/",gtin:"0711719737025",title:"Final Fantasy VII",edition:"Platinum",country:"Germany",evidenceNote:"Source page title/EAN/edition checked; eBay.de product 2321757262 and listing 305689001909 provide weak secondary metadata corroboration. No physical inspection."},
 {sourceUrl:"https://www.psxpaldb.com/variants/final-fantasy-vii/00900-es-platinum-multiway-jewel-three-disk-hologram-b/",gtin:"0711719737124",title:"Final Fantasy VII",edition:"Platinum",country:"Spain",evidenceNote:"Source page title/EAN/edition checked; eBay.es listing 376918776836 provides weak secondary metadata corroboration. No physical inspection."},
 {sourceUrl:"https://www.psxpaldb.com/variants/crash-bandicoot-2/00967-uk-original-mini-jewel-black-bordered-pal-hologram/",gtin:"0711719698821",title:"Crash Bandicoot 2: Cortex Strikes Back",edition:"Original",country:"UK",evidenceNote:"Source page title/EAN/launch release checked; PSko.cz title/EAN corroboration. Marketplace edition metadata conflated; no physical inspection."}
];
if(packet.status!=="REVIEW_REQUIRED_NOT_APPROVED"||packet.source.version!=="2026.12"||packet.source.sha256!=="6384ca7f55491417baee7869a916f6035b7000c463b28288f2312499d406ebbb"||!Array.isArray(packet.rows))throw Error("Unexpected review packet");
const selected=[],held=[];
for(const rec of recommendations){
 const matches=packet.rows.filter(r=>r.sourceUrl===rec.sourceUrl&&r.gtin===rec.gtin&&r.title.toLowerCase()===rec.title.toLowerCase()&&r.edition===rec.edition&&Array.isArray(r.countries)&&r.countries.includes(rec.country));
 if(matches.length!==1){held.push({title:rec.title,gtin:rec.gtin,reason:"NO_EXACT_ELIGIBLE_CANDIDATE"});continue;}
 const row=matches[0];
 selected.push({sourceRecord:row.sourceRecord,catalogueId:row.catalogueId,sourceUrl:row.sourceUrl,digest:row.digest,decision:"APPROVE_REFERENCE_FACTS",scope,reviewedBy:reviewer,reviewedAt:"2026-12-11",evidenceNote:rec.evidenceNote});
}
if(!selected.length)throw Error("No exact eligible pilot records");
if(option){
 if(selected.length!==2||selected[0].sourceRecord!==292||selected[1].sourceRecord!==329)throw Error("Pilot baseline changed");
 const rows=reviewedUKRows(packet);
 if(option==="--reviewed-pal")rows.push(...reviewedMultiMarketRows(packet));
 for(const row of rows){
  selected.push({...row,decision:"APPROVE_REFERENCE_FACTS",scope,reviewedBy:"Codex (AI-assisted comparison of pinned CSV to legacy records)"});
 }
 for(const sourceRecord of [141,1324,2044,2045,2046]){
  held.push({sourceRecord,reason:"LEGACY_EDITION_DISAGREEMENT"});
 }
}
const draft={status:"PROPOSED_PILOT_NOT_ACTIVATED",manifestHash:packet.manifestHash,rights:{decision:"APPROVED_FOR_REFERENCE_FACTS",sourceVersion:packet.source.version,sourceSha256:packet.source.sha256,licence:packet.source.licence,scope,reviewedBy:reviewer,reviewedAt:"2026-12-11",provenanceNotes:"Publisher explicitly licenses dataset facts CC BY 4.0 for commercial reuse; credit required, photos excluded. Publisher upstream provenance not independently guaranteed. Limited documentary pilot only."},rows:selected,held:[...held,{title:"Tekken 3",gtin:"0711719742920",reason:"CONFLICTING_EXTERNAL_CATALOGUE_METADATA"}]};
await writeFile(output,JSON.stringify(draft,null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({status:draft.status,selected:selected.length,held:draft.held},null,2));
