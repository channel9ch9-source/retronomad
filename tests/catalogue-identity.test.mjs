import test from "node:test";
import assert from "node:assert/strict";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {searchEbayCandidates} from "../backend/ebay-browse-provider.js";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {readFile} from "node:fs/promises";
const fixture=[
 {id:"ps1:synthetic-1",title:"Moonlit Circuit",platform:"PS1",aliases:["Night Circuit"],coverage:"BASE_ONLY"},
 {id:"ps1:synthetic-2",title:"Moonlit Circuit II",platform:"PS1",aliases:["Night Circuit 2"],coverage:"BASE_ONLY"},
 {id:"ps2:synthetic-1",title:"Moonlit Circuit",platform:"PS2",aliases:[],coverage:"BASE_ONLY"},
 {id:"ps1:collision-a",title:"Sun Garden",platform:"PS1",aliases:["Solar Garden"],coverage:"BASE_ONLY"},
 {id:"ps1:collision-b",title:"Sun Garden Deluxe",platform:"PS1",aliases:["Solar Garden"],coverage:"BASE_ONLY"},
 {id:"ps1:ff7",title:"Final Fantasy VII",platform:"PS1",aliases:["Final Fantasy 7"],coverage:"PALSCOUT_DEEP"},
 {id:"ps1:ff8",title:"Final Fantasy VIII",platform:"PS1",aliases:[],coverage:"PALSCOUT_DEEP"}
];
const resolver=createCatalogueIdentityResolver(fixture);
test("recognizes a base-only catalogue title and alias, not a substring or wrong platform",()=>{
 assert.equal(resolver.resolveTitle("PS1 Night Circuit PAL","PS1").id,"ps1:synthetic-1");
 assert.equal(resolver.resolveTitle("PS2 Moonlit Circuit PAL","PS2").id,"ps2:synthetic-1");
 assert.equal(resolver.resolveTitle("PS1 Night Circuitry PAL","PS1").status,"NONE");
 assert.equal(resolver.resolveTitle("Dreamcast Moonlit Circuit","Dreamcast").status,"NONE");
});
test("longer sequel title wins over its prefix; independent titles and shared aliases stay ambiguous",()=>{
 assert.equal(resolver.resolveTitle("Moonlit Circuit II PS1 PAL","PS1").id,"ps1:synthetic-2");
 assert.equal(resolver.resolveTitle("Moonlit Circuit + Sun Garden PS1","PS1").status,"AMBIGUOUS");
 assert.equal(resolver.resolveTitle("Solar Garden PS1","PS1").status,"AMBIGUOUS");
 assert.equal(resolver.resolveTarget({game:"Solar Garden",platform:"PS1"}),null);
 assert.equal(resolver.resolveTarget({game:"Solar Garden",platform:"PS1",catalogueId:"ps1:collision-b"}).id,"ps1:collision-b");
 assert.equal(resolver.resolveTarget({game:"Moonlit Circuit",platform:"PS2",catalogueId:"ps1:synthetic-1"}),null);
 assert.equal(resolver.resolveTitle("Final Fantasy VII PS1 Platinum + FFVIII demo","PS1").id,"ps1:ff7");
});
test("adapter uses canonical identity but base-only listings stay unverified and unrelated titles are filtered",async()=>{
 const target={game:"Night Circuit",platform:"PS1",catalogueId:"ps1:synthetic-1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib"};
 const result=await searchEbayCandidates(target,{identityResolver:resolver,client:{search:async t=>{
  assert.equal(t.game,"Moonlit Circuit");
  return {total:3,rows:[
   {source:"ebay",title:"Night Circuit PS1 PAL UK black label CIB"},
   {source:"ebay",title:"Moonlit Circuit II PS1 PAL UK black label CIB"},
   {source:"ebay",title:"Moonlit Circuit + Sun Garden PS1 PAL"}
  ]};
 }}});
 assert.equal(result.rows[0].classification.game,"Moonlit Circuit");
 assert.equal(result.rows[0].classification.catalogueIdentity.coverage,"BASE_ONLY");
 assert.equal(result.rows[0].match.state,"REVIEW");
 assert.equal(result.rows[0].presentation.tier,"NEEDS_REVIEW");
 assert.equal(result.rows.find(x=>x.title.includes("Circuit II")).match.state,"FILTERED");
 assert.equal(result.rows.find(x=>x.title.includes("+")).match.state,"REVIEW");
});
test("unresolved catalogue target rejects before contacting eBay",async()=>{
 await assert.rejects(searchEbayCandidates({game:"Solar Garden",platform:"PS1"},{identityResolver:resolver,client:{search:async()=>{throw Error("unexpected call");}}}),{code:"catalogue_target_unresolved"});
});
test("resolver indexes the existing repository catalogue without modifying records or promoting coverage",async()=>{
 const document=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
 const aliases=JSON.parse(await readFile(new URL("../catalogue/search-aliases.json",import.meta.url),"utf8"));
 const index=buildCatalogueSearchIndex(document,aliases.aliases||{},aliases.suppressAliases||{});
 const full=createCatalogueIdentityResolver(index);
 assert.equal(full.size,index.length);
 assert.ok(full.size>5000);
 for(const platform of ["PS1","PS2","Dreamcast"]){
  const game=index.find(x=>x.platform===platform&&x.coverage==="BASE_ONLY");
  assert.ok(game);
  assert.equal(full.resolveTarget({game:game.title,platform,catalogueId:game.id}).coverage,"BASE_ONLY");
 }
});
