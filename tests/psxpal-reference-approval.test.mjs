import test from "node:test";
import assert from "node:assert/strict";
import {SOURCE} from "../scripts/psxpal-source-audit-core.mjs";
import {candidateDigest,prepareReviewedPsxPalReferences} from "../scripts/psxpal-reference-approval.mjs";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
const game={id:"ps1:fictional",title:"Fictional Circuit",platform:"PS1"};
const resolveGame=t=>t.catalogueId===game.id&&t.game===game.title&&t.platform===game.platform?game:null;
const candidate={sourceRecord:1,sourceUrl:"https://www.psxpaldb.com/variants/fictional-circuit/fictional-variant/",sourceVersion:SOURCE.version,sourceSha256:SOURCE.sha256,status:"AGREED_CANDIDATE_NOT_APPROVED",canPromote:false,catalogueId:game.id,title:game.title,platform:"PS1",edition:"EA Classics",market:"PAL",countries:["UK"],identifiers:[{kind:"GTIN",scope:"PACKAGING",value:"0711719610021"}],attributes:{}};
const scope="PACKAGING_GTIN_AND_RELEASE_DESCRIPTORS_ONLY";
const review=()=>({rights:{decision:"APPROVED_FOR_REFERENCE_FACTS",sourceVersion:SOURCE.version,sourceSha256:SOURCE.sha256,licence:SOURCE.licence,reviewedBy:"Fictional test reviewer",reviewedAt:"2026-12-11",provenanceNotes:"Synthetic test only; no real approval.",scope},rows:[{sourceRecord:1,sourceUrl:candidate.sourceUrl,catalogueId:game.id,digest:candidateDigest(candidate),decision:"APPROVE_REFERENCE_FACTS",reviewedBy:"Fictional test reviewer",reviewedAt:"2026-12-11",scope,evidenceNote:"Synthetic test evidence only."}]});
test("approval gate requires source rights review and exact row decision bound to candidate digest",()=>{
 assert.throws(()=>prepareReviewedPsxPalReferences([candidate],{rows:[]},{resolveGame}),/rights review required/);
 assert.throws(()=>prepareReviewedPsxPalReferences([candidate],{...review(),rows:[]},{resolveGame}),/row reviews required/);
 assert.throws(()=>prepareReviewedPsxPalReferences([{...candidate,edition:"Original"}],review(),{resolveGame}),/stale row approval/);
 const result=prepareReviewedPsxPalReferences([candidate],review(),{resolveGame});
 assert.equal(result.approvedCount,1);
 assert.equal(result.document.variants[0].edition,"EA Classics");
 assert.deepEqual(result.document.variants[0].attributes,{});
 const index=createReleaseReferenceIndex(result.document,{resolveGame});
 assert.equal(index.lookup({catalogueId:game.id,platform:"PS1",identifiers:candidate.identifiers}).status,"PACKAGING_REFERENCE");
 assert.deepEqual(index.lookup({catalogueId:game.id,platform:"PS1",identifiers:candidate.identifiers}).attributes,{});
 assert.throws(()=>prepareReviewedPsxPalReferences([candidate],review(),{resolveGame,existing:result.document}),/duplicate approved/);
});
test("even a matching review digest cannot authorize unsupported packaging-language fields",()=>{
 const altered={...candidate,attributes:{packaging:{value:["en"]}}};
 const r=review();r.rows[0].digest=candidateDigest(altered);
 assert.throws(()=>prepareReviewedPsxPalReferences([altered],r,{resolveGame}),/field scope/);
});
