import test from "node:test";
import assert from "node:assert/strict";
import {collectPrivateCopyEvidence,refinePrivateCompleteness} from "../backend/private-copy-evidence.js";
import {searchEbayCandidates,normalizeEbayItem} from "../backend/ebay-browse-provider.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const game={id:"ps1:fixture",title:"Moonlit Circuit",platform:"PS1",coverage:"BASE_ONLY"};
const resolver=createCatalogueIdentityResolver([game]);
const target={catalogueId:game.id,game:game.title,platform:game.platform,releasePreference:"pal-compatible",editionPreference:"any",completeness:"cib",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true};
test("separate language attributes never derive printed language from game language, generic English version, PAL or disc serial",()=>{
 for(const title of ["English game","English version","English language","PAL SCES-00867","English manual"]){
  const v=collectPrivateCopyEvidence({title});
  assert.equal(v.englishMaterials,"UNKNOWN",title);
 }
 assert.equal(collectPrivateCopyEvidence({title:"English game"}).attributes.gameLanguage.state,"SUPPORTED");
 assert.equal(collectPrivateCopyEvidence({title:"English manual"}).attributes.manual.state,"SUPPORTED");
});
test("positive printed claim, negative claim, conflict and indirect UK claim remain distinct",()=>{
 for(const title of ["English cover","Packaging is in English","Box printed in English"]){
  const v=collectPrivateCopyEvidence({title});
  assert.equal(v.englishMaterials,"SUPPORTED",title);
  assert.equal(v.languageBasis,"PACKAGING_CLAIM");
 }
 assert.equal(collectPrivateCopyEvidence({title:"UK PAL"}).languageBasis,"UK_RELEASE_CLAIM");
 assert.equal(collectPrivateCopyEvidence({title:"Not UK PAL"}).englishMaterials,"UNKNOWN");
 assert.equal(collectPrivateCopyEvidence({title:"German cover"}).englishMaterials,"CONTRADICTED");
 assert.equal(collectPrivateCopyEvidence({title:"Cover not in English"}).englishMaterials,"CONTRADICTED");
 assert.equal(collectPrivateCopyEvidence({title:"English cover",sellerDescriptionEvidence:"French manual."}).englishMaterials,"CONFLICTING");
 for(const title of ["English cover not included","Possibly English cover","English or German cover","Not English cover"]){
  assert.notEqual(collectPrivateCopyEvidence({title}).englishMaterials,"SUPPORTED",title);
 }
});
test("explicit language item specifics are separate from ordinary classifier text and have fixed provenance",()=>{
 const row=normalizeEbayItem({itemId:"v1|123456789012|0",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012",title:"Moonlit Circuit PS1 PAL CIB",localizedAspects:[{name:"Packaging Language",value:"English"},{name:"Game Language",value:"French"},{name:"Language",value:"English"}]});
 assert.equal(row.itemSpecifics["packaging language"],undefined);
 const v=collectPrivateCopyEvidence(row);
 assert.equal(v.englishMaterials,"SUPPORTED");assert.equal(v.attributes.gameLanguage.state,"CONTRADICTED");
 assert.deepEqual(v.attributes.packaging.claims,[{source:"ITEM_SPECIFIC",code:"EXPLICIT_LANGUAGE",polarity:"positive"}]);
 assert.ok(!JSON.stringify(v).includes("Moonlit Circuit"));
});
test("private completeness distinguishes manual mention from complete physical copy",()=>{
 for(const title of ["Manual included","Includes manual"])assert.equal(refinePrivateCompleteness({title},{completeness:"complete"}),"unknown");
 for(const title of ["Boxed with manual","CIB","Complete","Sealed"])assert.equal(refinePrivateCompleteness({title},{completeness:"complete"}),"complete");
 assert.equal(refinePrivateCompleteness({title:"Complete"},{completeness:"incomplete"}),"incomplete");
});
test("owner evidence path lifts reference-coverage blocker only when actual claims support all preferences, leaving legacy path unchanged",async()=>{
 const rows=[
 {source:"ebay",title:"Moonlit Circuit PS1 PAL CIB English cover"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL CIB English game"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL CIB English cover",description:"German manual"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL English cover manual included"},
 {source:"ebay",title:"Moonlit Circuit PAL CIB English cover",itemSpecifics:{platform:["Sony PlayStation"]}},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL CIB English cover",description:"Missing disc 2"}
 ];
 const client={search:async()=>({rows,total:rows.length})};
 const result=await searchEbayCandidates(target,{client,identityResolver:resolver,privateEvidence:true});
 const find=t=>result.rows.find(r=>r.title===t);
 assert.equal(find(rows[0].title).presentation.tier,"LIKELY_MATCH");
 assert.equal(find(rows[1].title).presentation.tier,"NEEDS_REVIEW");
 assert.equal(result.rows.find(r=>r.description==="German manual").presentation.tier,"NEEDS_REVIEW");
 assert.equal(find(rows[3].title).presentation.tier,"NEEDS_REVIEW");
 assert.equal(find(rows[4].title).presentation.tier,"LIKELY_MATCH");
 assert.equal(result.rows.find(r=>r.description==="Missing disc 2").presentation.tier,"EXCLUDED");
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
 const legacy=await searchEbayCandidates(target,{client,identityResolver:resolver});
 assert.ok(legacy.rows.every(r=>r.copyEvidence===undefined&&r.presentation.tier!=="LIKELY_MATCH"));
});


test("explicit multilingual printed-language lists include English without treating other printed languages as conflicts",()=>{
 for(const title of ["English and German cover","English & French packaging","Cover printed in English, German and French","English, German and French cover"]){
  const v=collectPrivateCopyEvidence({title});assert.equal(v.englishMaterials,"SUPPORTED",title);assert.equal(v.attributes.packaging.state,"SUPPORTED",title);
 }
 const structured=collectPrivateCopyEvidence({languageSpecifics:{"packaging language":["English, French"]}});
 assert.equal(structured.englishMaterials,"SUPPORTED");
 assert.equal(collectPrivateCopyEvidence({title:"French and German cover"}).englishMaterials,"CONTRADICTED");
});
test("independent language scopes and ambiguous alternatives stay separate",()=>{
 for(const title of ["English cover and German manual","English cover, German manual","Cover in English and manual in German"]){
  const v=collectPrivateCopyEvidence({title});assert.equal(v.attributes.packaging.state,"SUPPORTED",title);assert.equal(v.attributes.manual.state,"CONTRADICTED",title);assert.equal(v.englishMaterials,"CONFLICTING",title);
 }
 for(const title of ["English or German cover","English / German cover","Cover in English and German manual","English cover or German cover","Not English and German cover","Possibly English and German cover"]){
  assert.notEqual(collectPrivateCopyEvidence({title}).englishMaterials,"SUPPORTED",title);
 }
 assert.equal(collectPrivateCopyEvidence({title:"English and French game"}).englishMaterials,"UNKNOWN");
 assert.equal(collectPrivateCopyEvidence({title:"English cover",description:"German cover"}).englishMaterials,"CONFLICTING");
});
test("affirmative component enumeration can support contents, not partial, duplicated or uncertain lists",()=>{
 for(const title of ["Disc, case and manual","Manual + original case + game disc","Includes manual, disc and box"]){
  assert.equal(refinePrivateCompleteness({title},{completeness:"unknown",itemType:"GAME"}),"complete",title);
 }
 for(const title of ["Disc, case and box","Disc or case and manual","Possibly disc, case and manual","Disc, case and manual not included","Only disc, case and manual","Disc, case and manual sold separately"]){
  assert.equal(refinePrivateCompleteness({title},{completeness:"unknown",itemType:"GAME"}),"unknown",title);
 }
 assert.equal(refinePrivateCompleteness({title:"Complete your collection"},{completeness:"complete"}),"unknown");
 assert.equal(refinePrivateCompleteness({title:"Disc, case and manual"},{completeness:"incomplete",missingGameDisc:true}),"incomplete");
});
test("private seller evidence supports multilingual component-list listings without altering shared path",async()=>{
 const rows=[
 {source:"ebay",title:"Moonlit Circuit PS1 PAL English & German cover",description:"Disc, case and manual"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL English cover and German manual",description:"Disc, case and manual"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL English cover",description:"Manual, original case and disc"},
 {source:"ebay",title:"Moonlit Circuit PS1 PAL English cover",description:"Disc, case and manual. Missing disc 2"}
 ];
 const client={search:async()=>({rows,total:rows.length})};
 const result=await searchEbayCandidates(target,{client,identityResolver:resolver,privateEvidence:true});
 const find=(r)=>result.rows.find(x=>x.title===r.title&&x.description===r.description);
 assert.equal(find(rows[0]).presentation.tier,"LIKELY_MATCH");
 assert.equal(find(rows[1]).presentation.tier,"NEEDS_REVIEW");
 assert.equal(find(rows[2]).presentation.tier,"LIKELY_MATCH");
 assert.equal(find(rows[3]).presentation.tier,"EXCLUDED");
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
 const legacy=await searchEbayCandidates(target,{client,identityResolver:resolver});
 assert.ok(legacy.rows.every(r=>r.copyEvidence===undefined&&r.presentation.tier!=="LIKELY_MATCH"));
});


test("resolved canonical title words do not poison private completeness or language claims",()=>{
 const classification={catalogueIdentity:{status:"UNIQUE",title:"Moonlit no Circuit"},completeness:"complete",itemType:"GAME"};
 assert.equal(refinePrivateCompleteness({title:"Moonlit no Circuit PS1 PAL CIB",classification},classification),"complete");
 assert.equal(refinePrivateCompleteness({title:"Moonlit no Circuit PS1 PAL",classification},classification),"unknown");
 assert.equal(refinePrivateCompleteness({title:"Moonlit no Circuit PS1 PAL CIB not included",classification},classification),"unknown");
 const lang={catalogueIdentity:{status:"UNIQUE",title:"English Cover"},completeness:"complete"};
 assert.equal(collectPrivateCopyEvidence({title:"English Cover PS1 PAL CIB",classification:lang}).englishMaterials,"UNKNOWN");
 assert.equal(collectPrivateCopyEvidence({title:"English Cover PS1 PAL CIB German cover",classification:lang}).englishMaterials,"CONTRADICTED");
});
test("title scoping cannot override explicit missing discs or strip ambiguous name or seller detail",()=>{
 const c={catalogueIdentity:{status:"UNIQUE",title:"Moonlit no Circuit"},completeness:"incomplete",missingGameDisc:true};
 assert.equal(refinePrivateCompleteness({title:"Moonlit no Circuit CIB",classification:c},c),"incomplete");
 const a={catalogueIdentity:{status:"AMBIGUOUS",title:"Moonlit no Circuit"},completeness:"complete"};
 assert.equal(refinePrivateCompleteness({title:"Moonlit no Circuit CIB",classification:a},a),"unknown");
 const lang={catalogueIdentity:{status:"UNIQUE",title:"English Cover"}};
 assert.equal(collectPrivateCopyEvidence({title:"English Cover PS1 PAL",description:"English cover",classification:lang}).englishMaterials,"SUPPORTED");
});
test("private search recognizes CIB after a game name containing no, while missing manual remains excluded",async()=>{
 const g={id:"ps1:moonlit-no-circuit",title:"Moonlit no Circuit",platform:"PS1",coverage:"BASE_ONLY"};
 const identityResolver=createCatalogueIdentityResolver([g]);
 const t={...target,catalogueId:g.id,game:g.title};
 const rows=[{source:"ebay",title:g.title+" PS1 PAL CIB English cover"},{source:"ebay",title:g.title+" PS1 PAL English cover no manual"}];
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:rows.length})}});
 assert.equal(result.rows.find(r=>r.title===rows[0].title).presentation.tier,"LIKELY_MATCH");
 assert.equal(result.rows.find(r=>r.title===rows[1].title).presentation.tier,"EXCLUDED");
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
});

test("private search does not mistake a uniquely resolved leading game alias for merchandise",async()=>{
 const g={id:"ps2:fixture-cup",title:"Moonlit Football",aliases:["Moonlit World Cup","Moonlit World Cup Tournament"],platform:"PS2",coverage:"BASE_ONLY"};
 const identityResolver=createCatalogueIdentityResolver([g]);
 const t={...target,catalogueId:g.id,game:g.title,platform:g.platform};
 const rows=[
  {source:"ebay",title:"Moonlit World Cup PS2 PAL CIB English cover"},
  {source:"ebay",title:"Moonlit World Cup Tournament PS2 PAL CIB English cover"},
  {source:"ebay",title:"Moonlit World Cup PS2 PAL CIB English cover mug"},
  {source:"ebay",title:"Moonlit World Cup Tournament PS2 PAL poster"},
  {source:"ebay",title:"Moonlit World Cup PS2 PAL CIB English cover",description:"Missing disc 2"}
 ];
 const client={search:async()=>({rows,total:rows.length})};
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client});
 const find=r=>result.rows.find(x=>x.title===r.title&&x.description===r.description);
 assert.equal(find(rows[0]).presentation.tier,"LIKELY_MATCH");
 assert.equal(find(rows[1]).presentation.tier,"LIKELY_MATCH");
 for(const row of rows.slice(2))assert.equal(find(row).presentation.tier,"EXCLUDED",row.title);
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
 const legacy=await searchEbayCandidates(t,{identityResolver,client});
 assert.equal(legacy.rows.find(r=>r.title===rows[0].title&&!r.description).presentation.tier,"EXCLUDED");
});
test("ambiguous aliases cannot suppress merchandise rejection",async()=>{
 const a={id:"ps2:a",title:"Moonlit Football",aliases:["Moonlit World Cup"],platform:"PS2",coverage:"BASE_ONLY"};
 const b={id:"ps2:b",title:"Starlit Football",aliases:["Moonlit World Cup"],platform:"PS2",coverage:"BASE_ONLY"};
 const identityResolver=createCatalogueIdentityResolver([a,b]);
 const t={...target,catalogueId:a.id,game:a.title,platform:a.platform};
 const rows=[{source:"ebay",title:"Moonlit World Cup PS2 PAL CIB English cover"}];
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:1})}});
 assert.equal(result.rows[0].presentation.tier,"EXCLUDED");
});

test("private item classification distinguishes transliterated title phrases from genuine demo and empty-case claims",async()=>{
 const games=[
 {id:"ps2:doko",title:"Doko Demo Moon",platform:"PS2",aliases:["Doko Demo Moonlight"],coverage:"BASE_ONLY"},
 {id:"ps2:no",title:"Moonlit no Game",platform:"PS2",coverage:"BASE_ONLY"},
 {id:"ps2:demo",title:"Moonlit Circuit Demo",platform:"PS2",coverage:"BASE_ONLY"}];
 const identityResolver=createCatalogueIdentityResolver(games);
 for(const [g,positive,negative] of [
 [games[0],"Doko Demo Moon PS2 PAL CIB English cover",["Doko Demo Moon PS2 PAL CIB English cover demo only","Doko Demo Moon PS2 PAL CIB English cover promotional copy"]],
 [games[1],"Moonlit no Game PS2 PAL CIB English cover",["Moonlit no Game PS2 PAL English cover no game","Moonlit no Game PS2 PAL CIB English cover case only"]]
 ]){
  const t={...target,platform:g.platform,game:g.title,catalogueId:g.id};
  const rows=[{source:"ebay",title:positive},...negative.map(title=>({source:"ebay",title})),{source:"ebay",title:positive,description:"Missing disc 2"},{source:"ebay",title:positive,description:"No game included; empty case"},{source:"ebay",title:positive,description:"Standalone demo"}];
  const client={search:async()=>({rows,total:rows.length})};
  const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client});
  assert.equal(result.rows.find(x=>x.title===positive&&!x.description).presentation.tier,"LIKELY_MATCH");
  for(const row of rows.slice(1))assert.equal(result.rows.find(x=>x.title===row.title&&x.description===row.description).presentation.tier,"EXCLUDED",row.title+" "+row.description);
  assert.ok(result.rows.every(x=>x.match.state!=="MATCH"));
  const legacy=await searchEbayCandidates(t,{identityResolver,client});
  assert.equal(legacy.rows.find(x=>x.title===positive&&!x.description).presentation.tier,"EXCLUDED");
 }
 const g=games[2],t={...target,platform:g.platform,game:g.title,catalogueId:g.id};
 const rows=[{source:"ebay",title:g.title+" PS2 PAL CIB English cover"}];
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:1})}});
 assert.equal(result.rows[0].presentation.tier,"EXCLUDED");
});
test("literal alias title phrase can be scoped only at a console boundary",async()=>{
 const g={id:"ps2:moon",title:"Moonlit Circuit",aliases:["Doko Demo Moon"],platform:"PS2",coverage:"BASE_ONLY"};
 const identityResolver=createCatalogueIdentityResolver([g]);
 const t={...target,platform:g.platform,game:g.title,catalogueId:g.id};
 const rows=[{source:"ebay",title:"Doko Demo Moon PS2 PAL CIB English cover"},{source:"ebay",title:"Doko Demo Moon demo disc PS2 PAL CIB English cover"}];
 const result=await searchEbayCandidates(t,{identityResolver,privateEvidence:true,client:{search:async()=>({rows,total:2})}});
 assert.equal(result.rows.find(x=>x.title===rows[0].title).presentation.tier,"LIKELY_MATCH");
 assert.equal(result.rows.find(x=>x.title===rows[1].title).presentation.tier,"EXCLUDED");
});
