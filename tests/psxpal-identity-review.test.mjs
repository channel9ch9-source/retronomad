import test from "node:test";
import assert from "node:assert/strict";
import {reviewKeys,reviewPsxPalIdentity} from "../scripts/psxpal-identity-review.mjs";
const catalogue={games:[
 {id:"ps1:fiction",platform:"PS1",title:"The Fiction Game: Return",aliases:["Fiction Alt"]},
 {id:"ps1:other",platform:"PS1",title:"Other Game",aliases:["OtherGame"]},
 {id:"ps1:sequel",platform:"PS1",title:"Other Game 2",aliases:[]},
 {id:"ps2:wrong",platform:"PS2",title:"The Fiction Game: Return",aliases:[]}
]};
const row=(title,alt_title="",release_type="Original")=>({title,alt_title,release_type});
test("moves trailing article before subtitle while preserving digits and title words",()=>{
 assert.ok(reviewKeys("Fiction Game, The: Return").includes("the fiction game return"));
 assert.ok(!reviewKeys("Other Game 2").includes("othergame"));
});
test("expanded suggestions are review only and exclude multipacks",()=>{
 const {counts,reviewed}=reviewPsxPalIdentity([row("Fiction Game, The: Return"),row("Fiction Game, The: Return","","Double"),row("Other Game 3")],catalogue);
 assert.equal(counts.singleReview,1);assert.equal(counts.bundleExcluded,1);assert.equal(counts.stillUnmatched,1);
 assert.deepEqual(reviewed[0].reviewCandidateIds,["ps1:fiction"]);assert.ok(reviewed.every(x=>!x.canPromote));
});
test("distinguishes canonical and alias-only joins and conflicting alternate title",()=>{
 const {counts,reviewed}=reviewPsxPalIdentity([row("Other Game"),row("Fiction Alt"),row("Other Game","Other Game 2")],catalogue);
 assert.equal(counts.uniqueCanonical,1);assert.equal(counts.uniqueAliasOnly,1);assert.equal(counts.ambiguous,1);assert.equal(counts.disjointTitleAlt,1);assert.equal(reviewed[2].disjointTitleAlt,true);
});
test("compact key collision never selects a preferred candidate",()=>{
 const c={games:[{id:"ps1:1",platform:"PS1",title:"AB C"},{id:"ps1:2",platform:"PS1",title:"A BC"}]};
 const {reviewed}=reviewPsxPalIdentity([row("ABC")],c);
 assert.equal(reviewed[0].status,"ambiguousReview");assert.deepEqual(reviewed[0].reviewCandidateIds,["ps1:1","ps1:2"]);
});
