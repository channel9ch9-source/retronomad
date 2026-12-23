// Audit candidate completeness without accessing the incumbent IGDB catalogue.
// No guessed matches, no artwork, no provider API calls, no production writes.
import {readFile,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {validateCatalogue,normalizeCatalogueTitle,buildCatalogueSearchIndex,findCatalogueMatches} from "../shared/catalogue-core.js";
// Purposive collector smoke set, NOT representative recall. Titles chosen
// independently for platform diversity, sequels, regional naming and punctuation.
export const targets={
 PS1:["Final Fantasy VII","Final Fantasy VIII","Final Fantasy IX","Silent Hill","Metal Gear Solid","Resident Evil","Resident Evil 2","Resident Evil 3: Nemesis","Castlevania: Symphony of the Night","Vagrant Story","Tekken 3","Gran Turismo","Gran Turismo 2","Suikoden II","Parasite Eve","Dino Crisis","Crash Bandicoot","Spyro the Dragon","Legacy of Kain: Soul Reaver","Ridge Racer Type 4"],
 PS2:["Metal Gear Solid 2: Sons of Liberty","Metal Gear Solid 3: Snake Eater","Silent Hill 2","Silent Hill 3","Final Fantasy X","Final Fantasy XII","Shadow of the Colossus","Ico","God of War","God of War II","Grand Theft Auto III","Grand Theft Auto: Vice City","Grand Theft Auto: San Andreas","Shadow Hearts: Covenant","Medal of Honor: Rising Sun","Okami","Persona 3","Persona 4","Devil May Cry","Gran Turismo 4"],
 Dreamcast:["Shenmue","Shenmue II","Jet Set Radio","Jet Grind Radio","Skies of Arcadia","Crazy Taxi","Crazy Taxi 2","Soulcalibur","Sonic Adventure","Sonic Adventure 2","Resident Evil Code: Veronica","Phantasy Star Online","Power Stone","Power Stone 2","Marvel vs. Capcom 2","Ikaruga","Rez","Space Channel 5","Grandia II","Virtua Tennis"]
};
export function auditCandidate(document){
 const validation=validateCatalogue(document);
 if(!validation.ok)throw Error("Candidate schema invalid");
 const counts={},names=new Map(),ids=new Set();
 for(const g of document.games){
  if(!Object.hasOwn(targets,g.platform)||!/^Q[1-9]\d*$/.test(g.externalRefs?.wikidata||"")||g.id!==g.platform.toLowerCase()+":wd-"+g.externalRefs.wikidata.toLowerCase()||g.artwork!==null||g.releaseIntelligence?.coverage!=="BASE_ONLY"||!g.provenance?.length||g.provenance.some(p=>p.source!=="WIKIDATA"||p.license!=="CC0")||g.releaseYear!==null)throw Error("Candidate provenance or scope violation");
  if(ids.has(g.id))throw Error("Duplicate ID");ids.add(g.id);
  const c=counts[g.platform]??={records:0,withAliases:0,withGameLevelDate:0};
  c.records++;if(g.aliases.length)c.withAliases++;
  if(g.provenance.some(p=>p.gameLevelPublicationDates?.length))c.withGameLevelDate++;
  for(const title of [g.title,...g.aliases]){
   const k=g.platform+"|"+normalizeCatalogueTitle(title);
   if(!names.has(k))names.set(k,new Set());
   names.get(k).add(g.id);
  }
 }
 const collisions=[...names].filter(([,owners])=>owners.size>1).map(([key,owners])=>({key,ids:[...owners]}));
 const index=buildCatalogueSearchIndex(document);
 const checks=Object.entries(targets).flatMap(([platform,titles])=>titles.map(title=>{
  const key=platform+"|"+normalizeCatalogueTitle(title);
  const exact=[...(names.get(key)||[])];
  const results=findCatalogueMatches(index,title,platform);
  return {platform,title,status:exact.length===0?"MISSING":exact.length>1?"AMBIGUOUS":results[0]?.id===exact[0]?"FOUND":"RANKED_LOWER",ids:exact};
 }));
 return {counts,collisions,checks,total:document.games.length,smokeCounts:checks.reduce((a,c)=>(a[c.status]=(a[c.status]||0)+1,a),{})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const dir=process.argv[2];if(!dir)throw Error("Candidate directory required");
 const result=auditCandidate(JSON.parse(await readFile(join(dir,"candidate.json"),"utf8")));
 await writeFile(join(dir,"audit.json"),JSON.stringify(result,null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify(result,null,2));
}
