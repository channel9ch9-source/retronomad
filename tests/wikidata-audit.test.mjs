import test from "node:test";
import assert from "node:assert/strict";
import {auditCandidate} from "../scripts/audit-wikidata-candidate.mjs";
import {buildCandidate} from "../scripts/import-wikidata-candidate.mjs";
const binding=(id,title,alias)=>({game:{value:"https://www.wikidata.org/entity/"+id},label:{value:title,"xml:lang":"en"},...(alias?{alias:{value:alias,"xml:lang":"en"}}:{})});
const make=()=>buildCandidate({PS1:[binding("Q123","Final Fantasy VII"),binding("Q124","Final Fantasy VII")],PS2:[binding("Q234","God of War")],Dreamcast:[binding("Q345","Jet Set Radio","Jet Grind Radio")]}, "2026-12-06T00:00:00Z").document;
test("audit reports title collisions, alias coverage and missing smoke targets without inventing matches",()=>{
 const result=auditCandidate(make());
 assert.equal(result.total,4);assert.equal(result.checks.length,60);
 assert.equal(result.counts.Dreamcast.withAliases,1);
 assert.equal(result.checks.find(x=>x.title==="Final Fantasy VII").status,"AMBIGUOUS");
 assert.equal(result.checks.find(x=>x.title==="Jet Grind Radio").status,"FOUND");
 assert.equal(result.checks.find(x=>x.title==="Shenmue").status,"MISSING");
 assert.equal(result.collisions.length,1);
});
test("audit rejects scope and provenance contamination",()=>{
 for(const change of [{artwork:{rightsStatus:"APPROVED",assetUrl:"https://example.invalid/art.jpg",source:"test"}},{releaseYear:1997},{releaseIntelligence:{coverage:"PALSCOUT_DEEP"}},{provenance:[{source:"IGDB",license:"unknown"}]}]){
  const doc=make();Object.assign(doc.games[0],change);assert.throws(()=>auditCandidate(doc));
 }
});
