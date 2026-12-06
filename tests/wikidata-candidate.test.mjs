import test from "node:test";
import assert from "node:assert/strict";
import {buildCandidate,makeQuery,makeEnrichmentQuery,joinEnrichment,smokeSearch} from "../scripts/import-wikidata-candidate.mjs";
import {findCatalogueMatches} from "../shared/catalogue-core.js";
const lit=value=>({type:"literal",value,"xml:lang":"en"});
const row=(qid,label,alias,date)=>({game:{type:"uri",value:"http://www.wikidata.org/entity/"+qid},label:lit(label),...(alias?{alias:lit(alias)}:{}),...(date?{date:{type:"literal",value:date}}:{})});
const fixture=()=>({PS1:[row("Q1","Silent Hill","SH","1999-01-31T00:00:00Z"),row("Q1","Silent Hill","SH"),row("Q2","Other Game","SH"),row("Q3","Same Game"),row("Q4","Same Game"),row("Q5","???"),row("Q6","First"),row("Q6","Second")],PS2:[row("Q1","Silent Hill","Silent Hill"),row("Q7","Metal Gear Solid 3: Snake Eater","MGS3")],Dreamcast:[row("Q8","Shenmue","Shenmue: The Game")]});
const at="2026-11-28T00:00:00Z";
test("candidate schema, source boundary, stable platform/QID identity and date scope",()=>{
 const {document,index,report}=buildCandidate(fixture(),at);
 assert.equal(document.games.length,7);
 assert.equal(index.length,7);
 assert.equal(report.counts.PS1.uniqueGamePlatformPairs,6);
 assert.equal(report.counts.PS1.held,2);
 const g=document.games.find(x=>x.id==="ps1:wd-q1");
 assert.deepEqual(g.externalRefs,{wikidata:"Q1"});
 assert.equal(g.releaseYear,null);
 assert.deepEqual(g.provenance[0].gameLevelPublicationDates,["1999-01-31T00:00:00Z"]);
 assert.ok(document.games.every(g=>g.artwork===null&&g.releaseIntelligence.coverage==="BASE_ONLY"&&g.provenance[0].license==="CC0"));
 assert.ok(document.games.some(x=>x.id==="ps2:wd-q1"));
 const changed=fixture();changed.PS1=changed.PS1.map(r=>r.game.value.endsWith("/Q1")?{...r,label:lit("New Title")}:r);
 assert.equal(buildCandidate(changed,at).document.games.find(x=>x.id===g.id).title,"New Title");
});
test("ambiguous aliases suppressed and same-title QIDs retained for review",()=>{
 const {index,report}=buildCandidate(fixture(),at);
 assert.equal(findCatalogueMatches(index,"SH","PS1").length,0);
 assert.equal(findCatalogueMatches(index,"Same Game","PS1").length,2);
 assert.equal(report.review.filter(r=>r.reason==="AMBIGUOUS_ALIAS_SUPPRESSED").length,2);
 assert.equal(report.review.filter(r=>r.reason==="SAME_TITLE_REVIEW").length,1);
 assert.equal(findCatalogueMatches(index,"MGS3","PS2")[0].id,"ps2:wd-q7");
 assert.equal(smokeSearch(index).find(r=>r.title==="Silent Hill").status,"FOUND");
 assert.equal(smokeSearch(index).find(r=>r.title==="Final Fantasy VII").status,"MISSING_OR_RANKED_LOWER");
});
test("row order and exact repetitions do not change candidate or index",()=>{
 const input=fixture(), reversed=Object.fromEntries(Object.entries(input).map(([p,r])=>[p,[...r].reverse()]));
 const a=buildCandidate(input,at), b=buildCandidate(reversed,at);
 assert.deepEqual(a.document,b.document);assert.deepEqual(a.index,b.index);
});
test("malformed and empty source fails closed",()=>{
 const empty=fixture();empty.Dreamcast=[];
 assert.throws(()=>buildCandidate(empty,at),/empty bindings/);
 const bad=fixture();bad.PS1[0].game.value="https://example.invalid/Q1";
 assert.throws(()=>buildCandidate(bad,at),/Unexpected game/);
 const nonEnglish=fixture();nonEnglish.PS1[0].label["xml:lang"]="fr";
 assert.throws(()=>buildCandidate(nonEnglish,at),/English label/);
});
test("query only uses explicit platform, direct game class and English metadata",()=>{
 assert.match(makeQuery("PS1"),/wd:Q10677/);
 assert.match(makeQuery("PS2"),/wd:Q10680/);
 assert.match(makeQuery("Dreamcast"),/wd:Q184198/);
 assert.match(makeQuery("PS1"),/wd:Q7889/);
 assert.throws(()=>makeQuery("toString"),/Unsupported platform/);
});

test("base selection and bounded enrichment remain separate",()=>{
 assert.doesNotMatch(makeQuery("PS1"),/altLabel|P577/);
 assert.match(makeEnrichmentQuery(["Q1","Q2"]),/VALUES \?game \{ wd:Q1 wd:Q2 \}/);
 assert.throws(()=>makeEnrichmentQuery(["Q1 }"]),/Invalid enrichment/);
 assert.throws(()=>makeEnrichmentQuery(Array(251).fill("Q1")),/Invalid enrichment/);
 const base=[row("Q1","Silent Hill"),row("Q2","Other Game")];
 const meta=[{game:base[0].game,alias:lit("SH")}];
 assert.deepEqual(joinEnrichment(base,meta,["Q1"]),[{...meta[0],label:base[0].label}]);
 assert.deepEqual(joinEnrichment(base,[],["Q2"]),[]);
 assert.throws(()=>joinEnrichment(base,meta,["Q2"]),/Unexpected enrichment/);
});

test("default multilingual labels and aliases are accepted with source language provenance",()=>{
 assert.match(makeQuery("Dreamcast"),/LANG\(\?label\) = "mul"/);
 assert.match(makeQuery("Dreamcast"),/NOT EXISTS/);
 const f=fixture();const entry=row("Q99","Jet Set Radio","Jet Grind Radio");entry.label["xml:lang"]="mul";entry.alias["xml:lang"]="mul";f.Dreamcast.push(entry);
 const {document,index}=buildCandidate(f,at);
 const game=document.games.find(g=>g.id==="dreamcast:wd-q99");
 assert.deepEqual(game.provenance[0].labelLanguages,["mul"]);
 assert.equal(findCatalogueMatches(index,"Jet Grind Radio","Dreamcast")[0].id,game.id);
 assert.deepEqual(joinEnrichment([entry],[{game:entry.game,alias:entry.alias}],["Q99"])[0].label,entry.label);
});
