// Offline helper. stdin contains only one decoded packaging barcode.
import {readFileSync} from "node:fs";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
import {PSXPAL_PILOT_DOCUMENT as pilot} from "../backend/psxpal-pilot-document.js";

const value=readFileSync(0,"utf8");
if(!/^(?:[0-9]{8}|[0-9]{12,13})$/.test(value))throw Error("Expected one packaging barcode");
const read=name=>JSON.parse(readFileSync(new URL("../catalogue/"+name,import.meta.url),"utf8"));
const aliases=read("search-aliases.json");
const games=buildCatalogueSearchIndex(read("base-catalogue.json"),aliases.aliases,aliases.suppressAliases);
const resolver=createCatalogueIdentityResolver(games);
const index=createReleaseReferenceIndex(pilot,{resolveGame:t=>resolver.resolveTarget(t)});
const identifiers=[{kind:"GTIN",scope:"PACKAGING",value}];
// Let the index validate the checksum and resolve UPC/EAN equivalents.
// A shared code cannot become unique by preselecting one of its games.
function review(){
  const targets=new Map(pilot.variants.map(v=>[v.catalogueId,v]));
  for(const {catalogueId,platform} of targets.values()){
    const result=index.lookup({catalogueId,platform,identifiers});
    if(["UNKNOWN","IDENTITY_CONFLICT"].includes(result.status))continue;
    if(result.status!=="PACKAGING_REFERENCE")return {status:"AMBIGUOUS"};
    const {id,title,market,identifiers:codes}=pilot.variants.find(v=>v.id===result.variantIds[0]);
    const identifier=codes.find(i=>i.kind==="GTIN"&&i.value.padStart(14,"0")===value.padStart(14,"0"));
    const citations=pilot.sources.filter(s=>identifier.sourceIds.includes(s.id)).map(s=>s.citation);
    return {status:"PACKAGING_CANDIDATE",reference:{id,catalogueId,title,platform,market,
      edition:result.packagingEdition,citations}};
  }
  return {status:"NO_PILOT_REFERENCE"};
}
console.log(JSON.stringify(review()));
