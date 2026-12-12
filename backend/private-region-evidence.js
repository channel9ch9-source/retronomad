// Private owner search only: scoped seller claims, not verified compatibility.
import {classifierForDiagnostics} from "./search-engine.js";
const classifier=classifierForDiagnostics();
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const esc=s=>s.replace(/[.*+?^$()|[\]\\{}]/g,"\\$&");
const markets=new Set(["UK_EXACT","UK_SHARED_PAL","PAL_SHARED","UK_COMPATIBLE_EU_ENGLISH","UK_VISUAL_REQUIRED","PAL_EUROPE","EUROPEAN_ENGLISH_MATERIALS"]);
const uncertainty=/\b(?:if|may|might|could|possibly|probably|unsure|not sure|unknown|cannot confirm|cant confirm|stock photo|example photo|replacement|reproduction|replica)\b/;
const unrelated=/\b(?:ships?|shipping|postage|delivery|dispatch|located|imported from|seller based|made in|printed in|works on|tested on|compatible with|plays on|region free|region locked)\b/;
const material="(?:cover|manual|booklet|instructions|packaging|box|case(?: artwork)?|audio|subtitles|game text|voice acting|language)";
const territory="(?:uk|british|england|european|europe|german|germany|french|france|italian|italy|spanish|spain|japanese|japan|american|usa|us|australian|australia)";
const regionWord="(?:pal(?:\\s+(?:uk|eu|europe|fr|de|it|es|aus))?|ntsc(?:\\s+(?:j|u\\s+c|u|us))?|"+territory+")";
function cleanText(text,target){
 let n=norm(text)
  // Hardware requirements describe the system, even when the seller
  // separately identifies an imported game in the same sentence.
  .replace(/\b(?:(?:requires|for use (?:only )?on) (?:an? )?)?(?:uk pal|pal uk|pal|ntsc(?: j| u c| u| us)?) (?:consoles?|machines?|tv|television|systems?|hardware)\b/g," ")
  .replace(/\brequires (?:an? )?(?:pal|ntsc)\b/g," ")
  // Strip the delivery or seller clause, never the preceding PAL/NTSC claim.
  .replace(/\b(?:free )?(?:uk |domestic |international )(?:postage|shipping|delivery|dispatch)\b/g," ")
  .replace(/\buk (?:based )?(?:seller|stock)\b/g," ");
 const title=norm(target.game);
 if(title)n=n.replace(new RegExp("\\b"+esc(title)+"\\b","g")," ");
 n=n.replace(new RegExp("\\b"+regionWord+"(?:\\s+(?:and|or)\\s+"+regionWord+")*\\s+"+material+"\\b","g")," ");
 n=n.replace(new RegExp("\\b"+material+"\\s+(?:(?:is|are|in|from|printed|written|language)\\s+)*"+regionWord+"(?:\\s+(?:and|or)\\s+"+regionWord+")*\\b","g")," ");
 return n.replace(/\s+/g," ").trim();
}
const patterns=[
 ["UK_RELEASE",/\b(?:uk pal|pal uk|uk (?:version|release|edition)|british (?:version|release|edition)|only for sale in the uk)\b/g],
 ["EUROPE_RELEASE",/\b(?:european pal|pal europe|pal eu|european (?:release|version|edition)|europe (?:release|version|edition))\b/g],
 ["CONTINENTAL_RELEASE",/\b(?:pal (?:fr|de|it|es|aus)|(?:german|french|italian|spanish|australian) (?:version|release|edition))\b/g],
 ["NTSC_J",/\b(?:ntsc j|japanese (?:version|release|edition|import)|japan (?:version|release|edition|import))\b/g],
 ["NTSC_U",/\b(?:ntsc (?:u c|u|us)|(?:us|usa|american|north american) (?:version|release|edition|import))\b/g],
 ["NTSC_GENERIC",/\bntsc\b/g],["PAL_GENERIC",/\bpal\b/g],
 ["PAL_SERIAL_FAMILY",/\b(?:sles|sces)\s?\d{5}\b/g],
 ["NTSC_SERIAL_FAMILY",/\b(?:slus|scus|slps|slpm|scps|scpm)\s?\d{5}\b/g]
];
function add(claims,source,code){
 if(!claims.some(x=>x.source===source&&x.code===code))claims.push({source,code});
}
function scan(n,source,claims,platform){
 if(!n||uncertainty.test(n)||unrelated.test(n))return;
 // Avoid reinterpreting a negated multiword phrase as a positive shorter claim.
 n=n.replace(/\b(?:not|no|non|unlike|rather than|except)\s+(?:(?:an?|the)\s+)?(?:uk pal|pal uk|ntsc u c|ntsc j|ntsc u|ntsc us|pal|ntsc)\b/g," ");
 for(const [code,re] of patterns){
  if(code.endsWith("SERIAL_FAMILY")&&platform==="Dreamcast")continue;
  for(const m of n.matchAll(re)){
   const prefix=n.slice(0,m.index),suffix=n.slice(m.index+m[0].length);
   if(/\b(?:not|no|non|unlike|rather than|except)\s+(?:(?:an?|the)\s+)?$/.test(prefix))continue;
   if(/^\s+(?:compatible|compatibility|consoles?|hardware|systems?|machines?|tv|television)\b/.test(suffix))continue;
   add(claims,source,code);
  }
 }
}
export function collectPrivateRegionEvidence(row,target){
 const claims=[];
 for(const [source,raw] of [["TITLE",row.title],["SUMMARY",row.description],["DETAIL",row.sellerDescriptionEvidence]]){
  // A question is not an assertion. Text after a title ending in "?"
  // can still supply independent region evidence.
  for(const part of String(raw||"").slice(0,6000).split(/[.!;\n]+/).slice(0,100)){
   scan(cleanText(part.slice(part.lastIndexOf("?")+1),target),source,claims,target.platform);
  }
 }
 const values=key=>Array.isArray(row.itemSpecifics?.[key])?row.itemSpecifics[key].slice(0,10):[];
 for(const v of values("region code")){
  if(typeof v!=="string"||v.includes("?"))continue;
  const n=norm(v);
  if(/^(?:pal|pal europe(?: australia)?|europe pal|pal eu)$/.test(n))add(claims,"REGION_CODE","PAL_GENERIC");
  else if(/^(?:pal uk|uk pal)$/.test(n))add(claims,"REGION_CODE","UK_RELEASE");
  else if(/^(?:ntsc j|ntsc japan)$/.test(n))add(claims,"REGION_CODE","NTSC_J");
  else if(/^(?:ntsc u c(?: us canada)?|ntsc u|ntsc us|ntsc usa)$/.test(n))add(claims,"REGION_CODE","NTSC_U");
  else if(n==="ntsc")add(claims,"REGION_CODE","NTSC_GENERIC");
 }
 for(const v of values("mpn")){
  if(typeof v!=="string"||v.includes("?"))continue;
  const n=norm(v);
  if(target.platform!=="Dreamcast"&&/^(?:sles|sces)\s?\d{5}$/.test(n))add(claims,"MPN","PAL_SERIAL_FAMILY");
  if(target.platform!=="Dreamcast"&&/^(?:slus|scus|slps|slpm|scps|scpm)\s?\d{5}$/.test(n))add(claims,"MPN","NTSC_SERIAL_FAMILY");
 }
 const codes=new Set(claims.map(c=>c.code));
 const pal=[...codes].some(x=>x.startsWith("PAL_")||x==="UK_RELEASE"||x==="EUROPE_RELEASE"||x==="CONTINENTAL_RELEASE");
 const ntsc=[...codes].some(x=>x.startsWith("NTSC_"));
 const uk=codes.has("UK_RELEASE"),eu=codes.has("EUROPE_RELEASE")||codes.has("CONTINENTAL_RELEASE"),continental=codes.has("CONTINENTAL_RELEASE");
 return {claims,hardwareFamily:pal&&ntsc?"CONFLICTING":pal?"PAL_CLAIM":ntsc?"NTSC_CLAIM":"UNKNOWN",territory:uk&&continental?"CONFLICTING":uk?"UK_CLAIM":eu?"NON_SPECIFIC_EUROPE_CLAIM":"UNKNOWN"};
}
function legacyBarcodeMarket(row,target){
 const values=["ean","upc"].flatMap(k=>Array.isArray(row.itemSpecifics?.[k])?row.itemSpecifics[k].slice(0,10):[]);
 const ids=values.filter(v=>typeof v==="string"&&/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(v)&&[...v].reverse().reduce((a,x,i)=>a+Number(x)*(i%2?3:1),0)%10===0);
 if(!ids.length||ids.length!==values.length)return null;
 const groups=ids.map(id=>classifier.findEvidence("",[id]).filter(x=>x[3]==="barcode"));
 if(groups.some(g=>!g.length))return null;
 const hits=groups.flat();
 if(hits.some(x=>norm(x[0])!==norm(target.game)||x[1]!==target.platform)||new Set(hits.map(x=>x[5])).size!==1)return null;
 return markets.has(hits[0][5])?hits[0][5]:null;
}
export function applyPrivateRegionEvidence(target,row){
 const c={...row.classification},regionEvidence=collectPrivateRegionEvidence(row,target);
 const {hardwareFamily,territory}=regionEvidence;
 const legacyMarket=legacyBarcodeMarket(row,target);
 const conflict=hardwareFamily==="CONFLICTING"||territory==="CONFLICTING"||(legacyMarket&&hardwareFamily==="NTSC_CLAIM")||(legacyMarket==="UK_EXACT"&&regionEvidence.claims.some(x=>x.code==="CONTINENTAL_RELEASE"));
 c.marketBucket=c.catalogMarket==="NO_OFFICIAL_UK_RETAIL"?"NO_OFFICIAL_UK_RETAIL":"";
 c.regionSignal={kind:"unknown",label:"No scoped region claim",confidence:"None"};
 c.compatibility={state:"review",label:"Hardware compatibility not independently confirmed"};
 if(conflict){
  c.regionSignal={kind:"conflicting",label:"Conflicting scoped region claims",confidence:"Conflict"};
  c.conflicts=[...new Set([...(c.conflicts||[]),"Seller region or release territory claims conflict."])];
 }else if(hardwareFamily==="NTSC_CLAIM"){
  c.regionSignal={kind:"foreign",label:"Seller claims NTSC region",confidence:"High"};
  if(c.itemType==="GAME"&&!c.isBundle)c.compatibility={state:"incompatible",label:"Seller claims non-PAL region"};
 }else if(legacyMarket&&c.itemType==="GAME"&&!c.isBundle&&c.catalogMarket!=="NO_OFFICIAL_UK_RETAIL"){
  c.marketBucket=legacyMarket;
  c.regionSignal={kind:"reference_barcode",label:"Seller-supplied barcode matches legacy release reference",confidence:"Medium"};
  c.compatibility={state:"compatible",label:"Legacy PAL-family reference; seller claim only"};
 }else if(hardwareFamily==="PAL_CLAIM"){
  const specific=territory!=="UNKNOWN"||regionEvidence.claims.some(x=>x.code==="PAL_SERIAL_FAMILY");
  c.regionSignal={kind:territory==="UK_CLAIM"?"uk_claim":territory==="NON_SPECIFIC_EUROPE_CLAIM"?"pal_europe":specific?"pal_serial":"pal_generic",label:"Scoped seller PAL-family claim",confidence:specific?"Medium":"Low"};
  if(specific&&c.itemType==="GAME"&&!c.isBundle){
   if(c.catalogMarket!=="NO_OFFICIAL_UK_RETAIL")c.marketBucket=territory==="UK_CLAIM"?"UK_VISUAL_REQUIRED":"PAL_EUROPE";
   c.compatibility={state:"compatible",label:"Seller PAL-family evidence only"};
  }
 }
 return {...row,classification:c,regionEvidence:{...regionEvidence,legacyBarcodeMarket:legacyMarket}};
}
// A strict UK target lacking proof is a review candidate, not a proven wrong market.
// Preserve other hard filters and never upgrade to MATCH.
export function refinePrivateRegionMatch(target,row,match){
 if(match.state!=="FILTERED"||!["uk-only","shared-pal"].includes(target.releasePreference))return match;
 if(row.classification.catalogMarket==="NO_OFFICIAL_UK_RETAIL"||row.regionEvidence.legacyBarcodeMarket==="UK_EXACT"||row.regionEvidence.legacyBarcodeMarket==="UK_SHARED_PAL")return match;
 if(!match.reasons.length||!match.reasons.every(x=>["Not an exact UK release.","Release falls outside the UK/shared-PAL target."].includes(x)))return match;
 return {...match,state:"REVIEW",reasons:["Exact requested UK release territory is not established."]};
}
