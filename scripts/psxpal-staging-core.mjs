// Offline research staging only. Never import into runtime or approved references.
import { normalizeCatalogueTitle } from "../shared/catalogue-core.js";
import { parseIgdbCsv } from "../shared/igdb-dump-csv.js";
import { createHash } from "node:crypto";
import { reviewPsxPalIdentity } from "./psxpal-identity-review.mjs";

export const SOURCE = Object.freeze({
  version: "2026.12",
  commit: "14b30b73b12a67e69ab8b9f3195f244f98984e15",
  sha256: "6384ca7f55491417baee7869a916f6035b7000c463b28288f2312499d406ebbb",
  bytes: 1853638, rows: 5644,
  url: "https://www.psxpaldb.com/dataset/",
  licence: "CC BY 4.0",
  status: "RESEARCH_ONLY_RIGHTS_REVIEW_PENDING"
});
const columns = "slug,url,serial,disk_suffix,disc_serial,title,alt_title,release_type,case_type,hologram,ean,no_ean,number_of_disks,disk_design,publishers,developers,languages,countries,case_stickers,loose_paperwork,tags".split(",");
export function isValidEan13(s) {
  return /^\d{13}$/.test(s) && [...s].reduce((a,x,i)=>a+Number(x)*(i%2?3:1),0)%10===0;
}
export async function readPinnedDataset(bytes) {
  if (bytes.length !== SOURCE.bytes || createHash("sha256").update(bytes).digest("hex") !== SOURCE.sha256)
    throw new Error("PSX PAL source checksum mismatch");
  const rows=[];
  for await (const row of parseIgdbCsv([new TextDecoder("utf-8",{fatal:true}).decode(bytes)],{requiredColumns:columns,maxColumns:columns.length,maxFieldChars:10000})) rows.push(row);
  if(rows.length!==SOURCE.rows) throw new Error("PSX PAL row count mismatch");
  return rows;
}
function add(map,key,value) {
  if(!key) return;
  if(!map.has(key)) map.set(key,[]);
  map.get(key).push(value);
}
function groupStats(map) {
  const shared=[...map.values()].filter(a=>a.length>1);
  return {distinct:map.size,shared:shared.length,
    sharedCrossTitle:shared.filter(a=>new Set(a.map(r=>r.title)).size>1).length,
    sharedCountrySets:shared.filter(a=>new Set(a.map(r=>r.countries)).size>1).length};
}
// Exact normalized title/alias union, no fuzzy selection. All candidate rows remain unapproved.
export function stagePsxPal(rows,catalogue) {
  if(!Array.isArray(rows)||!Array.isArray(catalogue?.games)) throw new Error("Invalid staging inputs");
  const ps1=catalogue.games.filter(g=>g.platform==="PS1");
  const index=new Map(),ean=new Map(),serial=new Map(),disc=new Map();
  const counts={unique:0,ambiguous:0,unmatched:0,eanPresent:0,validEAN:0,invalidEAN:0,noEAN:0,pending:0,caseSerial:0,explicitDiscSerial:0,languagePresent:0,countryPresent:0,contradictoryEAN:0};
  for(const g of ps1) for(const name of [g.title,...(g.aliases||[])]) add(index,normalizeCatalogueTitle(name),g.id);
  for(const r of rows) {
    if(isValidEan13(r.ean)) add(ean,r.ean,r);
    add(serial,r.serial,r); add(disc,r.disc_serial,r);
  }
  const review=reviewPsxPalIdentity(rows,catalogue);
  const staged=rows.map((r,i)=>{
    const candidateIds=[...new Set([...(index.get(normalizeCatalogueTitle(r.title))||[]),...(index.get(normalizeCatalogueTitle(r.alt_title))||[])])].sort();
    const joinStatus=candidateIds.length===1?"unique":candidateIds.length?"ambiguous":"unmatched";
    counts[joinStatus]++;
    const validEan=isValidEan13(r.ean),pending=r.slug.endsWith("_pending");
    if(r.ean){counts.eanPresent++;counts[validEan?"validEAN":"invalidEAN"]++;}
    if(r.no_ean==="true") counts.noEAN++;
    if(r.no_ean==="true"&&r.ean) counts.contradictoryEAN++;
    if(pending) counts.pending++;
    if(r.serial) counts.caseSerial++;
    if(r.disc_serial) counts.explicitDiscSerial++;
    if(r.languages) counts.languagePresent++;
    if(r.countries) counts.countryPresent++;
    return {sourceVersion:SOURCE.version,sourceCommit:SOURCE.commit,rowNumber:i+1,
      status:SOURCE.status,joinStatus,candidateIds,pending,identityReview:review.reviewed[i],
      identifiers:{barcode:validEan&&r.no_ean!=="true"?r.ean:null,
        barcodeShared:validEan&&(ean.get(r.ean)?.length||0)>1,
        invalidBarcode:!!r.ean&&!validEan,contradictoryBarcode:!!r.ean&&r.no_ean==="true",
        caseSerial:r.serial||null,caseSerialShared:(serial.get(r.serial)?.length||0)>1,
        explicitDiscSerial:r.disc_serial||null,discSerialShared:(disc.get(r.disc_serial)?.length||0)>1},
      sourceEdition:r.release_type||null,sourceCountries:r.countries||null,
      sourceDiscCount:r.number_of_disks||null,hasUnscopedLanguage:!!r.languages,
      packagingLanguages:null,manualLanguages:null,gameLanguages:null,expectedGameDiscs:null,
      canPromote:false};
  });
  return {report:{source:SOURCE,rows:rows.length,distinctTitles:new Set(rows.map(r=>r.title)).size,
    catalogueVersion:catalogue.catalogueVersion||null,ps1Games:ps1.length,counts,
    identifiers:{ean:groupStats(ean),caseSerial:groupStats(serial),explicitDiscSerial:groupStats(disc)},
    identityReview:review.counts,approvedRows:0},staged};
}
