import test from "node:test";
import assert from "node:assert/strict";
import {classifyCandidate} from "../backend/search-engine.js";
import {describeEbayCandidate,rankEbayCandidates} from "../backend/ebay-candidate-ranking.js";
const target={game:"Final Fantasy VII",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",excludeBundles:true,excludePromo:true};
const row=(title,t=target)=>classifyCandidate(t,{source:"ebay",title});
const describe=(title,t=target)=>describeEbayCandidate(t,row(title,t));
test("strong seller claims rank above unclear and excluded listings without upgrading MATCH",()=>{
 const input=[row("Final Fantasy VIII PS1 PAL UK black label CIB"),row("Final Fantasy VII PS1"),row("Final Fantasy VII PS1 PAL black label CIB"),row("Final Fantasy VII PS1 PAL UK black label CIB SCES-00867")];
 const ranked=rankEbayCandidates(target,input);
 assert.deepEqual(ranked.map(x=>x.presentation.tier),["LIKELY_MATCH","LIKELY_MATCH","NEEDS_REVIEW","EXCLUDED"]);
 assert.match(ranked[0].title,/SCES-00867/);
 assert.equal(ranked[0].match.state,"REVIEW");
 assert.ok(ranked[0].presentation.evidence.some(x=>x.includes("identifier")));
 assert.ok(ranked[0].presentation.cautions.some(x=>x.includes("not independently verified")));
 assert.ok(ranked[1].presentation.cautions.some(x=>x.includes("Generic PAL")));
 assert.equal(input[0].presentation,undefined);
});
test("strict UK market, missing platform and unknown delivered price cannot become likely matches",()=>{
 assert.notEqual(describe("Final Fantasy VII PS1 PAL black label CIB",{...target,releasePreference:"uk-only"}).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PAL UK black label CIB").tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 PAL UK black label CIB",{...target,maxDeliveredGbp:40}).tier,"LIKELY_MATCH");
});
test("wrong edition, sequel, incomplete set and explicit conflict cannot be promoted",()=>{
 assert.equal(describe("Final Fantasy VII PS1 PAL Platinum CIB").tier,"EXCLUDED");
 assert.equal(describe("Final Fantasy VIII PS1 PAL UK black label CIB").tier,"EXCLUDED");
 const t={...target,game:"Shenmue",platform:"Dreamcast",editionPreference:"any",completeness:"any"};
 assert.notEqual(describe("Shenmue Dreamcast PAL three discs only",t).tier,"LIKELY_MATCH");
 const m={...target,game:"Metal Gear Solid 3: Snake Eater",platform:"PS2",editionPreference:"any",completeness:"any"};
 assert.equal(describe("Metal Gear Solid 3 Snake Eater PS2 PAL SLES-82009",m).tier,"NEEDS_REVIEW");
});
test("bonus demo can be a likely budget candidate but standalone demo and bundle cannot",()=>{
 const t={...target,editionPreference:"budget-ok",completeness:"any"};
 assert.equal(describe("Final Fantasy VII PS1 Platinum UK PAL + FFVIII demo",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 PAL demo only",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII and Final Fantasy VIII PS1 PAL bundle",t).tier,"LIKELY_MATCH");
});
test("unrecognized match status never generates a verified or likely candidate",()=>{
 assert.equal(describeEbayCandidate(target,{...row("Final Fantasy VII PS1 PAL UK black label CIB"),match:{state:"MATCH",reasons:[]}}).tier,"NEEDS_REVIEW");
});

test("ordinary seller packaging shorthand qualifies on broad English PAL hunts",()=>{
 const t={...target,releasePreference:"pal-compatible",editionPreference:"any",completeness:"loose-ok",englishRequired:true};
 assert.equal(describe("Final Fantasy VII PS1 UK PAL boxed w/ manual black label",t).tier,"LIKELY_MATCH");
 assert.equal(describe("Final Fantasy VII PS1 PAL CIB English packaging",t).tier,"LIKELY_MATCH");
 assert.equal(describe("Final Fantasy VII PS1 PAL CIB manual in English",t).tier,"LIKELY_MATCH");
 assert.equal(describe("Final Fantasy VII PS1 PAL CIB",t).tier,"NEEDS_REVIEW");
 assert.notEqual(describe("Final Fantasy VII PS1 UK PAL boxed w/ manual German cover",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 PAL CIB not English packaging",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 PAL CIB not UK PAL",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 UK PAL boxed w/ manual missing disc 2",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 UK PAL disc only missing disc 2",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 UK PAL not boxed w/ manual",t).tier,"LIKELY_MATCH");
 assert.notEqual(describe("Final Fantasy VII PS1 UK PAL boxed w/ manual",{...t,maxDeliveredGbp:40}).tier,"LIKELY_MATCH");
 assert.equal(row("Final Fantasy VII PS1 UK PAL boxed w/ manual",t).match.state,"REVIEW");
});

test("reversed slash seller shorthand is recognized without treating missing discs as complete",()=>{
 const t={...target,releasePreference:"pal-compatible",editionPreference:"any",completeness:"loose-ok",englishRequired:true};
 for(const wording of ["boxed /w manual","boxed / W manual","boxed w/ manual"]){
  const title="Final Fantasy VII 7 Sony Playstation 1 "+wording+" PAL UK PS1 Black Label";
  assert.equal(row(title,t).classification.completeness,"complete");
  assert.equal(describe(title,t).tier,"LIKELY_MATCH");
  assert.notEqual(describe(title+" missing disc 2",t).tier,"LIKELY_MATCH");
  assert.notEqual(describe(title+" German manual",t).tier,"LIKELY_MATCH");
  assert.equal(row(title,t).match.state,"REVIEW");
 }
 assert.notEqual(describe("Final Fantasy VII PS1 PAL UK boxed w/o manual", {...t,completeness:"cib"}).tier,"LIKELY_MATCH");
});
