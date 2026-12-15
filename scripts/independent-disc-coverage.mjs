// Aggregate diagnostics only. Never export source rows or promote disc facts.
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {independentIndex} from "./independent-preview.mjs";
import {stageDiscMetadata,titleHint,verifyPinnedDat,SOURCE_STATUS} from "./cross-platform-disc-staging.mjs";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";

const formats={
 PS2:/^S[CL]ES-\d{5}$/,
 Dreamcast:/^(?:T-\d{4,5}D|MK-\d{5}|\d{3}-\d{4})-\d{2}(?:-\d)?$/
};
// Keep edition words in the base name. Only region, language tags and
// numeric disc annotations are allowed after it. Do not infer contents.
const suffix=/^\(Europe\)(?: \([A-Z][a-z](?:,[A-Z][a-z])*\))?(?: \(Disc [1-9]\d?\))?$/;
const key=value=>value.normalize("NFC").toLowerCase().replace(/[’']/g,"").replace(/[^\p{L}\p{N}\p{M}]+/gu," ").trim();
export function discCoverage(platform,rows,document){
 const {staged,report}=stageDiscMetadata(platform,rows,document);
 const resolver=createCatalogueIdentityResolver(document.games);
 const groups=new Map();
 // Group before filtering. A foreign, unknown or demo row may reuse a code.
 for(const [i,row] of rows.entries()){
  const code=row.serial?.trim().toUpperCase();
  if(!code)continue;
  if(!groups.has(code))groups.set(code,[]);
  groups.get(code).push(i);
 }
 const games=new Set();
 let eligible=0,withheld=0,multipleDiscLabels=0;
 for(const [code,indices] of groups){
  if(!formats[platform].test(code)||!indices.some(i=>rows[i].region==="Europe"))continue;
  const ids=new Set(),labels=new Set();
  const consistent=indices.every(i=>{
   const raw=rows[i],stage=staged[i],hint=titleHint(raw.name);
   if(stage.sourceSerial!==code||stage.joinStatus!=="single"||raw.region!=="Europe"||
      stage.nonRetailHint||!suffix.test(hint.suffix)||/\b(?:demo|promo|sample|preview|trial|prototype|kiosk|beta)\b/i.test(hint.baseTitle))return false;
   const game=resolver.resolveTarget({game:hint.baseTitle,platform});
   if(!game||game.id!==stage.candidateIds[0]||key(game.title)!==key(hint.baseTitle))return false;
   ids.add(game.id);
   const disc=hint.suffix.match(/\(Disc (\d+)\)$/);
   if(disc)labels.add(disc[1]);
   return true;
  });
  if(!consistent||ids.size!==1){withheld++;continue;}
  eligible++;
  if(labels.size>1)multipleDiscLabels++;
  games.add([...ids][0]);
 }
 return {platform,status:SOURCE_STATUS,catalogueGames:report.catalogueGames,sourceRows:rows.length,
  consistentSerialGroups:eligible,withheldSerialGroups:withheld,multipleDiscLabels,
  distinctGames:games.size,approvedRows:0};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [json,ps2,dc,...extra]=process.argv.slice(2);
 if(!dc||extra.length)throw Error("Expected Wikidata candidate JSON, pinned PS2 DAT and Dreamcast DAT");
 const doc=JSON.parse(await readFile(json,"utf8"));
 independentIndex(doc);
 const reports=[];
 for(const [platform,path] of [["PS2",ps2],["Dreamcast",dc]]){
  reports.push(discCoverage(platform,verifyPinnedDat(platform,await readFile(path)),doc));
 }
 console.log(JSON.stringify(reports,null,2));
}
