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


test("non-Latin aliases with ampersands never collapse to conjunctions or metadata words",()=>{
 const r=createCatalogueIdentityResolver([
  {id:"ps1:moon",title:"Moonlit Circuit",platform:"PS1",aliases:[]},
  {id:"ps1:other",title:"Other Game",platform:"PS1",aliases:["料理＆ワインの職人たち","ヴィーナス&ブレイブス","and","English","Game"]},
  {id:"ps1:accent",title:"Café Racer",platform:"PS1",aliases:["Cafe Racer"]}
 ]);
 assert.equal(r.resolveTitle("Moonlit Circuit PS1 PAL CIB English & German cover","PS1").id,"ps1:moon");
 assert.equal(r.resolveTitle("PS1 PAL English and German cover","PS1").status,"NONE");
 assert.equal(r.resolveTarget({game:"and",platform:"PS1"}),null);
 assert.equal(r.resolveTarget({game:"English",platform:"PS1"}),null);
 assert.equal(r.resolveTarget({game:"料理＆ワインの職人たち",platform:"PS1"}).id,"ps1:other");
 assert.equal(r.resolveTitle("料理＆ワインの職人たち PS1 PAL","PS1").id,"ps1:other");
 assert.equal(r.resolveTitle("Cafe Racer PS1","PS1").id,"ps1:accent");
 assert.equal(r.resolveTitle("Moonlit Circuit and Other Game PS1","PS1").status,"AMBIGUOUS");
});
test("actual full catalogue does not mistake printed-language conjunction for another game",async()=>{
 const document=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
 const aliases=JSON.parse(await readFile(new URL("../catalogue/search-aliases.json",import.meta.url),"utf8"));
 const index=buildCatalogueSearchIndex(document,aliases.aliases||{},aliases.suppressAliases||{});
 const r=createCatalogueIdentityResolver(index);
 for(const platform of ["PS1","PS2","Dreamcast"]){
  const g=index.find(x=>x.platform===platform&&r.resolveTitle(x.title+" "+platform+" PAL CIB English cover",platform).id===x.id);
  assert.ok(g);
  assert.equal(r.resolveTitle(g.title+" "+platform+" PAL CIB English & German cover",platform).id,g.id);
 }
});

test("narrow XI/XII canonical fallback resolves full leading title with explicit console",()=>{
 const r=createCatalogueIdentityResolver([
  {id:"ps2:base",title:"Moonlit Circuit",platform:"PS2"},
  {id:"ps2:11",title:"Moonlit Circuit 11: Red",platform:"PS2"},
  {id:"ps2:12",title:"Moonlit Circuit XII",platform:"PS2"},
  {id:"ps2:literal",title:"Veronica X",platform:"PS2"}
 ]);
 assert.equal(r.resolveTitle("Moonlit Circuit XI: Red PS2 PAL","PS2").id,"ps2:11");
 assert.equal(r.resolveTitle("Moonlit Circuit 12 PlayStation 2 PAL","PS2").id,"ps2:12");
 assert.equal(r.resolveTitle("Moonlit Circuit XI: Red PAL","PS2").id,"ps2:base");
 assert.equal(r.resolveTarget({game:"Moonlit Circuit XI: Red",platform:"PS2"}),null);
 assert.equal(r.resolveTitle("Veronica 10 PS2 PAL","PS2").status,"NONE");
 assert.equal(r.resolveTitle("Moonlit Circuit 1.XI PS2 PAL","PS2").id,"ps2:base");
 assert.equal(r.resolveTitle("Moonlit Circuit xi: Red PS2 PAL","PS2").id,"ps2:base");
});
test("supplemental numeral lookup preserves exact-name collisions and independent game titles",()=>{
 const r=createCatalogueIdentityResolver([
  {id:"ps2:11",title:"Moonlit Circuit 11",platform:"PS2"},
  {id:"ps2:roman",title:"Moonlit Circuit XI",platform:"PS2"},
  {id:"ps2:12",title:"Moonlit Circuit XII",platform:"PS2"},
  {id:"ps2:other",title:"Sun Garden",platform:"PS2"}
 ]);
 assert.equal(r.resolveTitle("Moonlit Circuit XI PS2 PAL","PS2").status,"AMBIGUOUS");
 assert.equal(r.resolveTitle("Moonlit Circuit 11 PS2 PAL","PS2").status,"AMBIGUOUS");
 assert.equal(r.resolveTitle("Moonlit Circuit 12 PS2 + Sun Garden","PS2").status,"AMBIGUOUS");
 assert.equal(r.resolveTarget({game:"Moonlit Circuit XI",platform:"PS2"}).id,"ps2:roman");
});
