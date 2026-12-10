// Offline, source-specific research metadata. No production use or approved reference facts.
import {createHash} from "node:crypto";
import {normalizeCatalogueTitle as norm} from "../shared/catalogue-core.js";

export const SOURCE_COMMIT="c6bfd134a1161805429f1cd28c7a981d25df7b78";
export const SOURCES=Object.freeze({
 PS2:Object.freeze({file:"Sony - PlayStation 2.dat",blob:"b7e8028711980f6ec74cf86f350642f4eca4b2d1",bytes:4209602,rows:13718}),
 Dreamcast:Object.freeze({file:"Sega - Dreamcast.dat",blob:"ce5936dceffa623a3b004a4db8a00d337330dd76",bytes:572392,rows:1915})
});
export const SOURCE_STATUS="RESEARCH_ONLY_SHAREALIKE_REVIEW_PENDING";
const regionNames=new Set("Europe,USA,Japan,Asia,Australia,UK,France,Germany,Spain,Italy,Korea,China,Taiwan,Russia,World,Netherlands,Sweden,Finland,Canada,Brazil,Portugal,Scandinavia,Denmark,Norway,Greece,Poland,Belgium,India,Austria,Switzerland,Mexico,Latin America,South Africa,New Zealand,Hong Kong".split(","));
const europeanMarketNames=new Set("Europe,UK,Australia,France,Germany,Spain,Italy,Netherlands,Sweden,Finland,Portugal,Scandinavia,Denmark,Norway,Greece,Poland,Belgium,Austria,Switzerland,South Africa,New Zealand".split(","));
export function titleHint(name){
 const tag=[...name.matchAll(/\(([^()]*)\)/g)].map(m=>m[1]).find(t=>t.split(",").some(r=>regionNames.has(r.trim()))&&name.includes(" ("+t+")"));
 if(!tag)return {baseTitle:name,recognizedTag:false,suffix:null};
 const pos=name.indexOf(" ("+tag+")");
 return {baseTitle:name.slice(0,pos).trim(),recognizedTag:true,suffix:name.slice(pos).trim()};
}
export function validSourceSerial(value){
 return typeof value==="string"&&/^[A-Z0-9][A-Z0-9 ._\/()\-]{0,79}$/i.test(value)&&value.trim()===value;
}
export function verifyPinnedDat(platform,bytes){
 if(!Object.hasOwn(SOURCES,platform))throw Error("unsupported platform");
 const source=SOURCES[platform];
 const hash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(bytes.length!==source.bytes||hash!==source.blob)throw Error("disc metadata Git blob mismatch");
 const rows=parseDiscDat(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(rows.length!==source.rows)throw Error("disc metadata row count mismatch");
 return rows;
}
// Specific to the pinned clrmamepro text format. Ignore ROM fields and hashes entirely.
// Reject malformed boundaries, duplicate fields and unexpected block shapes.
export function parseDiscDat(input){
 if(typeof input!=="string"||input.length>5_000_000)throw Error("invalid DAT input");
 const text=input.replace(/\r\n/g,"\n");
 const blocks=[...text.matchAll(/^game \(\n([\s\S]*?)\n\)$/gm)];
 if(!blocks.length||blocks.length!==(text.match(/^game \(/gm)||[]).length)throw Error("invalid DAT game boundaries");
 const remainder=text.replace(/^game \(\n[\s\S]*?\n\)$/gm,"").trim();
 if(!/^clrmamepro \(\n(?:\t[^\n]+\n)+\)$/.test(remainder))throw Error("invalid DAT header or trailing text");
 return blocks.map((b,i)=>{
  const fields=new Map();let roms=0;
  for(const l of b[1].split("\n")){
   if(/^\trom \( .+ \)$/.test(l)){roms++;continue;}
   const m=l.match(/^\t(name|region|serial|language) "(.*)"$/);
   const date=l.match(/^\t(releaseyear|releasemonth|releaseday) (?:"\d+"|\d+)$/);
   if(date)continue;
   if(!m||fields.has(m[1]))throw Error("invalid DAT field at row "+(i+1));
   fields.set(m[1],m[2]);
  }
  if(!fields.get("name")||roms!==1)throw Error("invalid DAT game row "+(i+1));
  return {rowNumber:i+1,name:fields.get("name"),region:fields.get("region")||null,serial:fields.get("serial")||null,languagePresent:!!fields.get("language")};
 });
}
function add(index,key,value){if(!key)return;if(!index.has(key))index.set(key,new Set());index.get(key).add(value);}
export function stageDiscMetadata(platform,rows,catalogue){
 if(!Object.hasOwn(SOURCES,platform)||!Array.isArray(rows)||!Array.isArray(catalogue?.games))throw Error("invalid stage inputs");
 const games=catalogue.games.filter(g=>g.platform===platform),titles=new Map(),serialTitles=new Map(),serialCandidates=new Map();
 for(const g of games)for(const t of [g.title,...(g.aliases||[])])add(titles,norm(t),g.id);
 const counts={rows:rows.length,missingRegion:0,missingSerial:0,invalidSerial:0,unrecognizedTitleSuffix:0,single:0,ambiguous:0,unmatched:0,europeanOrAustralianMarketRows:0,marketSingle:0,nonRetailHint:0};
 const staged=rows.map(r=>{
  const hint=titleHint(r.name),candidateIds=[...(titles.get(norm(hint.baseTitle))||[])].sort();
  const marketHint=!!r.region&&r.region.split(/[,/]/).some(x=>europeanMarketNames.has(x.trim()));
  const nonRetailHint=!!hint.suffix&&/\b(?:demo|beta|proto|prototype|sample|taikenban|trial|promo|unl|kiosk|preview)\b/i.test(hint.suffix);
  const joinStatus=candidateIds.length===1?"single":candidateIds.length?"ambiguous":"unmatched";
  counts[joinStatus]++;
  if(!r.region)counts.missingRegion++;
  if(!r.serial)counts.missingSerial++;
  if(r.serial&&!validSourceSerial(r.serial))counts.invalidSerial++;
  if(!hint.recognizedTag)counts.unrecognizedTitleSuffix++;
  if(marketHint){counts.europeanOrAustralianMarketRows++;if(joinStatus==="single")counts.marketSingle++;}
  if(nonRetailHint)counts.nonRetailHint++;
  const sourceSerial=validSourceSerial(r.serial)?r.serial:null;
  if(sourceSerial){add(serialTitles,sourceSerial,norm(hint.baseTitle));for(const id of candidateIds)add(serialCandidates,sourceSerial,id);}
  return {platform,rowNumber:r.rowNumber,sourceCommit:SOURCE_COMMIT,sourceStatus:SOURCE_STATUS,
    joinStatus,candidateIds,sourceSerial,sourceRegion:r.region,sourceLanguagePresent:r.languagePresent,
    hasEuropeanOrAustralianMarketHint:marketHint,nonRetailHint,hasUnrecognizedTitleSuffix:!hint.recognizedTag,
    packagingLanguages:null,manualLanguages:null,gameLanguages:null,expectedGameDiscs:null,edition:null,canPromote:false};
 });
 return {staged,report:{platform,sourceCommit:SOURCE_COMMIT,sourceStatus:SOURCE_STATUS,catalogueVersion:catalogue.catalogueVersion||null,catalogueGames:games.length,counts,
  distinctSourceNames:new Set(rows.map(r=>r.name)).size,distinctRawSerials:new Set(rows.map(r=>r.serial).filter(Boolean)).size,
  distinctUsableSerials:serialTitles.size,serialsAcrossTitleHints:[...serialTitles.values()].filter(s=>s.size>1).length,
  serialsAcrossCatalogueCandidates:[...serialCandidates.values()].filter(s=>s.size>1).length,approvedRows:0}};
}
