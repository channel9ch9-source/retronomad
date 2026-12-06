import test from "node:test";
import assert from "node:assert/strict";
import {classifyCandidate} from "../backend/search-engine.js";
import {applyEbayEvidenceChecks} from "../backend/ebay-evidence-checks.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const target={game:"Final Fantasy VII",platform:"PS1",catalogueId:"ps1:ff7",releasePreference:"uk-preferred",editionPreference:"any",completeness:"any",condition:"any"};
const identityResolver=createCatalogueIdentityResolver([{id:"ps1:ff7",title:"Final Fantasy VII",platform:"PS1",coverage:"PALSCOUT_DEEP"},{id:"ps1:ff8",title:"Final Fantasy VIII",platform:"PS1",coverage:"PALSCOUT_DEEP"}]);
function check(title,extra={},t=target){const row=classifyCandidate(t,{title,source:"ebay",...extra},{identityResolver});return applyEbayEvidenceChecks(t,row,{identityResolver});}
test("explicit wrong console is excluded instead of being inferred from search target",()=>{
 for(const platform of ["PS2","PS4","Xbox","Dreamcast"]){
  const row=check("Final Fantasy VII "+platform+" PAL UK");
  assert.equal(row.match.state,"FILTERED");assert.ok(row.match.reasons.some(x=>x.includes("Explicit seller platform")));
 }
});
test("conflicting seller platform and game name specifics stay under review",()=>{
 const row=check("Final Fantasy VII PS1 PAL UK black label CIB",{itemSpecifics:{platform:["Sony PlayStation 2"],"game name":["Final Fantasy VIII"]}});
 assert.notEqual(row.match.state,"MATCH");assert.ok(row.classification.conflicts.some(x=>x.includes("conflicting platform")));assert.ok(row.classification.conflicts.some(x=>x.includes("game-name")));
});
test("item price exceeding ceiling excludes even with unknown delivery",()=>{
 const row=check("Final Fantasy VII PS1 PAL UK black label CIB",{currency:"GBP",itemPrice:51},{...target,maxDeliveredGbp:50});
 assert.equal(row.match.state,"FILTERED");assert.ok(row.match.reasons.some(x=>x.includes("Item price alone")));
 const cheap=check("Final Fantasy VII PS1 PAL UK black label CIB",{currency:"GBP",itemPrice:49},{...target,maxDeliveredGbp:50});
 assert.equal(cheap.match.state,"REVIEW");assert.ok(cheap.match.reasons.some(x=>x.includes("Delivered GBP")));
});
