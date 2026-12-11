// Offline, version-pinned audit of CC BY 4.0 source facts. Candidate records
// are not approved references, never injected into runtime. No photos.
import {createHash} from "node:crypto";
export const SOURCE=Object.freeze({
 version:"2026.12",sha256:"6384ca7f55491417baee7869a916f6035b7000c463b28288f2312499d406ebbb",
 url:"https://raw.githubusercontent.com/psxpaldb/psxpal-dataset/2026.12/psxpal_variants.csv",
 citation:"PSX PAL Database (2026), PAL PlayStation release variants, version 2026.12",
 sourcePage:"https://www.psxpaldb.com/dataset/",doi:"https://doi.org/10.5281/zenodo.24718381",
 licence:"https://creativecommons.org/licenses/by/4.0/",
 modifications:"Exact catalogue name joins, checksum and scope validation, row-level quarantine and candidate projection; no artwork or inferred language."
});
const header="slug,url,serial,disk_suffix,disc_serial,title,alt_title,release_type,case_type,hologram,ean,no_ean,number_of_disks,disk_design,publishers,developers,languages,countries,case_stickers,loose_paperwork,tags".split(",");
export function parseCsv(input){
 const rows=[];let row=[],value="",quoted=false,closed=false;
 const field=()=>{row.push(value);value="";closed=false;};
 const line=()=>{field();rows.push(row);row=[];};
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(quoted){if(c==='"'){if(input[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
  if(c===","){field();continue;}
  if(c==="\n"||c==="\r"){if(c==="\r"&&input[i+1]==="\n")i++;line();continue;}
  if(closed)throw Error("unexpected CSV text after quote");
  if(c==='"'){if(value)throw Error("unexpected CSV quote");quoted=true;continue;}
  value+=c;
 }
 if(quoted)throw Error("unterminated CSV quote");
 if(row.length||value||closed)line();
 const keys=rows.shift();
 if(!keys||keys.length!==header.length||keys.some((k,i)=>k!==header[i]))throw Error("unexpected PSX PAL schema");
 return rows.map((r,i)=>{if(r.length!==keys.length)throw Error("invalid CSV width at record "+(i+1));return Object.fromEntries(keys.map((k,j)=>[k,r[j]]));});
}
export function verifySource(bytes){
 const hash=createHash("sha256").update(bytes).digest("hex");
 if(hash!==SOURCE.sha256)throw Error("PSX PAL source checksum mismatch");
 return parseCsv(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
// Literal title equality only, not fuzzy or Roman numeral normalization.
const nameKey=s=>String(s||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
const validGtin=s=>/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(s)&&[...s].reverse().reduce((n,d,i)=>n+Number(d)*(i%2?3:1),0)%10===0;
const gtinKey=s=>s.padStart(14,"0");
const countries=s=>s.split("|").map(x=>x.trim()).filter(Boolean);
const add=(map,k,v)=>{if(!map.has(k))map.set(k,new Set());map.get(k).add(v);};
const editionAllowed=new Set(["Original","Reprint","Platinum","Value Series Black Label"]);
export function auditPsxPal(rows,index,{nameKeyForReview=nameKey,editionTypes=editionAllowed}={}){
 const names=new Map(),games=new Map(),barcodes=new Map(),urls=new Map(),serials=new Map();
 for(const g of index.filter(g=>g.platform==="PS1")){
  games.set(g.id,g);
  for(const name of [g.title,...(g.aliases||[])])if(nameKeyForReview(name))add(names,nameKeyForReview(name),g.id);
 }
 // Count barcode ambiguity globally, including unresolved rows and placeholders.
 for(const [i,r] of rows.entries()){
  if(validGtin(r.ean))add(barcodes,gtinKey(r.ean),i);
  if(r.url)add(urls,r.url,i);
  if(r.disc_serial)add(serials,r.disc_serial,i);
 }
 const counts={rows:rows.length,sourceTitles:new Set(rows.map(r=>r.title)).size,ps1CatalogueGames:games.size,eanRecorded:0,eanValid:0,eanInvalid:0,eanAbsent:0,sharedGtinGroups:[...barcodes.values()].filter(s=>s.size>1).length,explicitDiscSerial:0,caseSerialRecorded:0,placeholder:0,identity:{unique:0,ambiguous:0,conflicting:0,unmatched:0},uniqueGames:0,uniqueIdentityWithValidGtin:0,candidateRows:0,candidateGames:0,quarantinedRows:0,quarantineReasons:{},releaseTypes:{},unscopedLanguageRows:0};
 const joined=new Set(),candidateGames=new Set(),candidates=[],quarantine=[];
 for(const [i,r] of rows.entries()){
  const reasons=[];
  const a=names.get(nameKeyForReview(r.title))||new Set(),b=names.get(nameKeyForReview(r.alt_title))||new Set();
  const ids=new Set([...a,...b]);
  const identity=a.size===1&&b.size===1&&[...a][0]!==[...b][0]?"conflicting":a.size>1||b.size>1||ids.size>1?"ambiguous":ids.size===1?"unique":"unmatched";
  counts.identity[identity]++;
  const g=identity==="unique"?games.get([...ids][0]):null;
  if(g)joined.add(g.id);else reasons.push("IDENTITY_"+identity.toUpperCase());
  counts.releaseTypes[r.release_type||"(unknown)"]=(counts.releaseTypes[r.release_type||"(unknown)"]||0)+1;
  if(r.languages)counts.unscopedLanguageRows++;
  if(r.serial)counts.caseSerialRecorded++;
  if(r.disc_serial)counts.explicitDiscSerial++;
  if(r.slug.endsWith("_pending")){counts.placeholder++;reasons.push("PLACEHOLDER");}
  if(!r.ean){counts.eanAbsent++;reasons.push("NO_RECORDED_GTIN");}
  else{counts.eanRecorded++;if(validGtin(r.ean)){counts.eanValid++;if(g)counts.uniqueIdentityWithValidGtin++;if(barcodes.get(gtinKey(r.ean)).size!==1)reasons.push("SHARED_GTIN");}else{counts.eanInvalid++;reasons.push("INVALID_GTIN");}}
  if(r.no_ean&&r.ean)reasons.push("GTIN_NEGATIVE_FLAG_CONFLICT");
  if(!editionTypes.has(r.release_type))reasons.push("RELEASE_TYPE_NOT_REVIEWED");
  if(!countries(r.countries).length)reasons.push("MARKET_UNKNOWN");
  if(!/^https:\/\/www\.psxpaldb\.com\/variants\/[a-z0-9-]+\/[a-z0-9_-]+\/$/i.test(r.url)||urls.get(r.url)?.size!==1)reasons.push("SOURCE_ROW_URL_UNCERTAIN");
  // Exact title or alias is a candidate join, not human-verified identity.
  const trace={sourceRecord:i+1,sourceUrl:r.url,sourceSlug:r.slug,sourceTitle:r.title,sourceAltTitle:r.alt_title};
  if(reasons.length){
   for(const reason of reasons)counts.quarantineReasons[reason]=(counts.quarantineReasons[reason]||0)+1;
   quarantine.push({...trace,catalogueId:g?.id??null,reasons});
   continue;
  }
  candidateGames.add(g.id);
  candidates.push({...trace,status:"CANDIDATE_NOT_APPROVED",catalogueId:g.id,title:g.title,platform:"PS1",edition:r.release_type,market:"PAL",countries:countries(r.countries),identifiers:[{kind:"GTIN",scope:"PACKAGING",value:r.ean}],attributes:{}});
 }
 counts.uniqueGames=joined.size;counts.candidateRows=candidates.length;counts.candidateGames=candidateGames.size;counts.quarantinedRows=quarantine.length;
 if(candidates.length+quarantine.length!==rows.length||Object.values(counts.identity).reduce((a,b)=>a+b,0)!==rows.length)throw Error("audit accounting mismatch");
 return {source:SOURCE,counts,candidates,quarantine};
}
