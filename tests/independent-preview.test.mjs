import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {runInNewContext} from "node:vm";
import {independentIndex,searchAssets,sampleGames} from "../scripts/independent-preview.mjs";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {findCatalogueMatches} from "../shared/catalogue-core.js";

// Synthetic importer-shaped data. These IDs make no claims about real Wikidata items.
const game = {
  platform:"PS2", title:"Fixture Adventure", aliases:["Fixture Quest"], id:"ps2:wd-q234",
  externalRefs:{wikidata:"Q234"}, artwork:null, releaseYear:null,
  releaseIntelligence:{coverage:"BASE_ONLY"},
  provenance:[{source:"WIKIDATA",sourceRef:"Q234",license:"CC0",sourceUrl:"https://www.wikidata.org/wiki/Q234"}]
};
const sample = (overrides={})=>({schemaVersion:1,source:"WIKIDATA_CANDIDATE",games:[{...game,...overrides}]});

test("independent preview resolves a candidate alias and keeps platform IDs separate",()=>{
  const doc=sample();
  doc.games.push({...game,platform:"PS1",id:"ps1:wd-q234"});
  const index=independentIndex(doc);
  assert.equal(findCatalogueMatches(index,"Fixture Quest","PS2")[0].id,game.id);
  const resolver=createCatalogueIdentityResolver(index);
  const target={game:game.title,platform:"PS2",catalogueId:game.id};
  assert.equal(resolver.resolveTarget(target).id,game.id);
  assert.equal(resolver.resolveTarget({...target,catalogueId:"ps2:fixture-adventure"}),null);
  assert.ok(index.every(row=>row.coverage==="BASE_ONLY" && !row.artwork));
});

test("independent preview rejects mixed provenance, release claims, empty and duplicate records",()=>{
  for(const changes of [
    {externalRefs:{wikidata:"Q234",igdb:"1"}},{platform:"PS1"},{releaseYear:2001},{artwork:{}},
    {provenance:[]},{provenance:[{...game.provenance[0],sourceRef:"Q777"}]},
    {provenance:[{...game.provenance[0],license:"unknown"}]},
    {releaseIntelligence:{coverage:"PALSCOUT_DEEP"}}
  ])assert.throws(()=>independentIndex(sample(changes)));
  for(const games of [[],[game,game]])assert.throws(()=>independentIndex({...sample(),games}));
  assert.throws(()=>independentIndex({...sample(),source:"OTHER"}));
  for(const path of ["catalogue-index.js","catalogue/base-catalogue.json","release-evidence.js",
    "catalogue/search-aliases.json","shared/release-evidence-data.js","backend/worker.js","wishlist.html"])
    assert.equal(searchAssets.has(path),false);
});

test("local sample needs no candidate or provider IDs",()=>{
  const resolver=createCatalogueIdentityResolver(sampleGames);
  assert.equal(resolver.size,3);
  for(const {id,platform,title} of sampleGames){
    assert.ok(id.startsWith("sample:"));
    assert.equal(resolver.resolveTarget({game:title,platform,catalogueId:id}).id,id);
  }
});

test("independent preview refuses live mode and artwork before reading files",()=>{
  for(const mode of [["--sample"],["--wikidata","unused"]])for(const option of ["--live","--artwork-demo"]){
    const run=spawnSync(process.execPath,["scripts/preview-ebay-search.mjs",...mode,option],
      {encoding:"utf8",timeout:5000});
    assert.equal(run.status,1);
    assert.match(run.stderr,/only supports simulated listings/);
  }
});

test("independent localhost origin only accepts simulated listings without account sync",()=>{
  const js=readFileSync("marketplace-ebay-preview.js","utf8");
  function enabled(origin,options={}){
    const window={location:{origin},APP_CONFIG:{ebayPreviewEnabled:true,ebayPreviewFixture:true,accountSyncEnabled:false,...options}};
    runInNewContext(js,{window});
    return window.GrailRavenEbayPreview.enabled();
  }
  const local="http://127.0.0.1:8790";
  assert.ok(enabled(local));
  for(const option of [{ebayPreviewEnabled:false},{ebayPreviewFixture:false},{accountSyncEnabled:true}])
    assert.equal(enabled(local,option),false);
  assert.equal(enabled("https://grailraven.com"),false);
});

test("duplicate game hints distinguish records without assigning edition, release year or identity",()=>{
  const doc=sample();
  doc.games[0].provenance=[{...game.provenance[0],gameLevelPublicationDates:["2001-01-01","1999-03-20"]}];
  doc.games.push({...game,id:"ps2:wd-q235",externalRefs:{wikidata:"Q235"},aliases:[],
    provenance:[{...game.provenance[0],sourceRef:"Q235",sourceUrl:"https://www.wikidata.org/wiki/Q235"}]});
  const index=independentIndex(doc);
  assert.equal(index.find(g=>g.id===game.id).recordHint,"Game year 1999 · Fixture Quest · Q234");
  assert.equal(index.find(g=>g.id!==game.id).recordHint,"Q235");
  assert.ok(index.every(g=>g.releaseYear===null && g.coverage==="BASE_ONLY"));
  const resolver=createCatalogueIdentityResolver(index);
  assert.equal(resolver.resolveTitle(game.title+" PS2 PAL CIB","PS2",{privateEvidence:true}).status,"AMBIGUOUS");
  assert.equal(independentIndex(sample())[0].recordHint,undefined);
});
