import test from "node:test";
import assert from "node:assert/strict";
import { buildStagedCandidateLookup,benchmarkStagedIdentifiers } from "../scripts/release-candidate-lookup.mjs";
const a="0000000000017",b="0000000000024",c="0000000000031";
const row=(rowNumber,barcode,caseSerial,candidateIds=["ps1:fiction"],explicitDiscSerial=null)=>({rowNumber,identifiers:{barcode,caseSerial,explicitDiscSerial},candidateIds,joinStatus:candidateIds.length===1?"unique":"unmatched",pending:false,identityReview:{multiRelease:false},canPromote:false});
const rows=[row(1,a,"CASE-1"),row(2,a,"CASE-2",[]),row(3,b,"CASE-3",["ps1:other"],"DISC-1")];
const barcode=value=>({kind:"BARCODE",value}),serial=value=>({kind:"CASE_SERIAL",value}),disc=value=>({kind:"DISC_SERIAL",value});
test("shared barcode remains globally ambiguous even when target selected; pair narrows",()=>{
 const f=buildStagedCandidateLookup(rows);
 assert.equal(f([barcode(a)],{catalogueId:"ps1:fiction"}).status,"AMBIGUOUS");
 const r=f([barcode(a),serial("CASE-1")],{catalogueId:"ps1:fiction"});
 assert.equal(r.status,"SINGLE_REFERENCE_CANDIDATE");assert.equal(r.candidates[0].rowNumber,1);assert.equal(r.canPromote,false);
});
test("unknown and contradictory identifiers cannot become single matches",()=>{
 const f=buildStagedCandidateLookup(rows);
 assert.equal(f([barcode(c)]).status,"UNKNOWN");assert.equal(f([barcode(a),serial("CASE-3")]).status,"CONFLICT");
 assert.equal(f([barcode(b),serial("MISSING")]).status,"INCOMPLETE");
 assert.throws(()=>f([barcode("bad")]),/invalid/);
});
test("case codes and disc serials never substitute for one another",()=>{
 const f=buildStagedCandidateLookup(rows);assert.equal(f([disc("CASE-1")]).status,"UNKNOWN");
 assert.equal(f([serial("DISC-1")]).status,"UNKNOWN");assert.equal(f([disc("DISC-1")]).candidates[0].rowNumber,3);
});
test("target mismatch and unjoined records remain visible; no promotion",()=>{
 const f=buildStagedCandidateLookup(rows);
 assert.equal(f([barcode(b)],{catalogueId:"ps1:fiction"}).candidates[0].targetAssociation,"DIFFERENT_GAME_CANDIDATE");
 assert.equal(f([serial("CASE-2")],{catalogueId:"ps1:fiction"}).candidates[0].targetAssociation,"UNMAPPED");
});
test("aggregate benchmark includes all rows and pair improvement",()=>{
 const r=benchmarkStagedIdentifiers(rows);assert.equal(r.uniqueBarcodeRows,1);assert.equal(r.uniquePairRows,3);assert.equal(r.pairResolvesSharedBarcode,2);assert.equal(r.singleGameUniquePair,2);
});
