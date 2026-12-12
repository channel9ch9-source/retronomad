import test from "node:test";
import assert from "node:assert/strict";
import {collectPrivateRegionEvidence} from "../backend/private-region-evidence.js";
import {searchEbayCandidates} from "../backend/ebay-browse-provider.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const target={game:"Moonlit Circuit",platform:"PS1",catalogueId:"ps1:fixture",releasePreference:"pal-compatible",editionPreference:"any",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const collect=(title,extra={})=>collectPrivateRegionEvidence({title,...extra},target);
test("printed materials, software language, shipping, and hardware compatibility wording do not establish disc territory",()=>{
 for(const title of ["Japanese manual","German cover","English and French packaging","UK box","Manual in Japanese","French audio","Shipping to UK","Works on PAL console","Not PAL","Not NTSC-J","Not UK PAL","Possibly PAL"]){
  assert.equal(collect(title).hardwareFamily,"UNKNOWN",title);
 }
 assert.equal(collect("Moonlit Circuit PAL Japanese manual").hardwareFamily,"PAL_CLAIM");
 assert.equal(collect("Moonlit Circuit French cover").territory,"UNKNOWN");
});
test("explicit region code, seller region and serial-family clues retain source and scope",()=>{
 assert.equal(collect("UK PAL").territory,"UK_CLAIM");
 assert.equal(collect("European PAL").territory,"NON_SPECIFIC_EUROPE_CLAIM");
 assert.equal(collect("Japanese import").hardwareFamily,"NTSC_CLAIM");
 assert.equal(collect("SLES-12345").territory,"UNKNOWN");
 assert.equal(collect("SLES-12345").hardwareFamily,"PAL_CLAIM");
 assert.equal(collect("UK cover",{itemSpecifics:{"region code":["NTSC-J"]}}).hardwareFamily,"NTSC_CLAIM");
 assert.ok(collect("",{itemSpecifics:{"region code":["PAL"]}}).claims.some(x=>x.source==="REGION_CODE"));
 assert.equal(collectPrivateRegionEvidence({title:"SLES-12345"},{...target,platform:"Dreamcast"}).hardwareFamily,"UNKNOWN");
});
test("PAL/NTSC contradictions do not resolve to a favorable claim",()=>{
 assert.equal(collect("PAL",{description:"NTSC-J"}).hardwareFamily,"CONFLICTING");
 assert.equal(collect("PAL or NTSC").hardwareFamily,"CONFLICTING");
 assert.equal(collect("UK PAL",{description:"German version"}).territory,"CONFLICTING");
});
test("private search region claims do not depend on printed language across supported platforms",async()=>{
 for(const platform of ["PS1","PS2","Dreamcast"]){
  const t={...target,platform,catalogueId:platform.toLowerCase()+":fixture"};
  const identityResolver=createCatalogueIdentityResolver([{id:t.catalogueId,title:t.game,platform,coverage:"BASE_ONLY"}]);
  const titles=[t.game+" "+platform+" PAL CIB Japanese manual",t.game+" "+platform+" CIB German cover",t.game+" "+platform+" NTSC-J CIB English cover",t.game+" "+platform+" PAL CIB"];
  const rows=titles.map(title=>({source:"ebay",title}));
  rows[3].description="NTSC-J";
  const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:rows.length})}});
  const find=i=>result.rows.find(r=>r.title===titles[i]);
  assert.equal(find(0).presentation.tier,"LIKELY_MATCH",platform);
  assert.equal(find(1).presentation.tier,"NEEDS_REVIEW",platform);
  assert.equal(find(2).presentation.tier,"EXCLUDED",platform);
  assert.equal(find(3).presentation.tier,"NEEDS_REVIEW",platform);
  assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
 }
});
test("strict UK territory lacking proof remains review, explicit NTSC remains excluded",async()=>{
 const t={...target,releasePreference:"uk-only"};
 const identityResolver=createCatalogueIdentityResolver([{id:t.catalogueId,title:t.game,platform:t.platform,coverage:"BASE_ONLY"}]);
 const rows=["UK PAL","SLES-12345","NTSC-J"].map(s=>({source:"ebay",title:t.game+" PS1 CIB "+s}));
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:rows.length})}});
 assert.equal(result.rows.find(r=>r.title.endsWith("UK PAL")).presentation.tier,"NEEDS_REVIEW");
 assert.equal(result.rows.find(r=>r.title.endsWith("SLES-12345")).presentation.tier,"NEEDS_REVIEW");
 assert.equal(result.rows.find(r=>r.title.endsWith("NTSC-J")).presentation.tier,"EXCLUDED");
});

test("UK and European PAL claims are compatible rather than contradictory",()=>{
 assert.equal(collect("UK PAL",{description:"European PAL"}).territory,"UK_CLAIM");
 assert.equal(collect("UK PAL",{description:"European PAL"}).hardwareFamily,"PAL_CLAIM");
});
test("hardware requirements and questioned part numbers do not establish release territory",()=>{
 for(const title of ["For use only on PAL consoles","Requires an NTSC machine","PAL TV","Requires a PAL PS2"]){
  assert.equal(collect(title).hardwareFamily,"UNKNOWN",title);
 }
 assert.equal(collect("NTSC-J import requires a PAL converter").hardwareFamily,"NTSC_CLAIM");
 assert.equal(collect("",{itemSpecifics:{mpn:["SLES-12345?"]}}).hardwareFamily,"UNKNOWN");
});
