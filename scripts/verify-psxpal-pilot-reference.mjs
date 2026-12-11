// Exercise proposed real reference facts on fabricated seller observations.
// Never calls a marketplace or uses actual seller photos.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
import {comparePrivateReleaseReference} from "../backend/private-release-reference.js";
const [path,expectedCount]=process.argv.slice(2);
if(!path)throw Error("Provide proposed pilot reference document");
const root=new URL("../",import.meta.url);
const catalogue=JSON.parse(await readFile(new URL("catalogue/base-catalogue.json",root),"utf8"));
const aliases=JSON.parse(await readFile(new URL("catalogue/search-aliases.json",root),"utf8"));
const games=buildCatalogueSearchIndex(catalogue,aliases.aliases||{},aliases.suppressAliases||{});
const resolver=createCatalogueIdentityResolver(games);
const document=JSON.parse(await readFile(path,"utf8"));
const index=createReleaseReferenceIndex(document,{resolveGame:t=>resolver.resolveTarget(t)});
const pilot=document.variants.filter(v=>v.id.startsWith("psxpal-2026-12-row-"));
assert.ok(pilot.length>0);
if(expectedCount!==undefined)assert.equal(pilot.length,Number(expectedCount));
for(const v of pilot){
 const target={catalogueId:v.catalogueId,platform:v.platform};
 const barcode=v.identifiers[0].value;
 const row={itemSpecifics:{ean:[barcode]}};
 const result=comparePrivateReleaseReference(target,row,index);
 assert.equal(result.status,"PACKAGING_REFERENCE");
 assert.equal(result.copyVerified,false);
 assert.deepEqual(result.attributes,{});
 assert.deepEqual(result.discrepancies,[]);
 assert.ok(["Original","Platinum"].includes(v.edition));
 const edition=v.edition==="Original"?"Budget / Reissue":"Original / Black Label";
 const conflict=comparePrivateReleaseReference(target,{...row,classification:{edition}},index);
 assert.deepEqual(conflict.discrepancies.map(d=>d.code),["SELLER_EDITION_DIFFERS_FROM_REFERENCE"]);
 assert.equal(conflict.copyVerified,false);
 assert.equal(comparePrivateReleaseReference(target,{itemSpecifics:{ean:[barcode,"2000000000015"]}},index).status,"INCOMPLETE_REFERENCE_EVIDENCE");
 assert.equal(comparePrivateReleaseReference(target,{title:barcode},index).status,"NO_SCOPED_IDENTIFIER");
 const other=games.find(g=>g.platform==="PS1"&&g.id!==v.catalogueId);
 assert.equal(comparePrivateReleaseReference({catalogueId:other.id,platform:"PS1"},row,index).status,"IDENTITY_CONFLICT");
}
console.log(JSON.stringify({proposedPilotVariants:pilot.length,scope:"OFFLINE_REFERENCE_COMPARISON_ONLY",marketplaceRequests:0,copyVerification:false}));
