import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {planCatalogueDiscovery,planPrivateExpandedQueries} from "../backend/catalogue-query-planner.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {runDiscoveryBenchmark} from "../scripts/discovery-benchmark-core.mjs";
const game={id:"ps1:night",title:"Night Circuit VII",platform:"PS1",aliases:["NC7","Shared Alias","Game"],coverage:"BASE_ONLY"};
const resolver=createCatalogueIdentityResolver([game,{id:"ps1:other",title:"Day Circuit",platform:"PS1",aliases:["Shared Alias"],coverage:"BASE_ONLY"}]);
test("bounded query expansion is catalogue driven, collision safe and preference independent",()=>{
 const plan=planCatalogueDiscovery({...game,englishRequired:true,maxDeliveredGbp:40},{identityResolver:resolver});
 assert.deepEqual(plan.queries.map(r=>r.query),["Night Circuit VII PS1","Night Circuit 7 PS1","NC7 PS1","Night Circuit VII PlayStation"]);
 assert.deepEqual(planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:1}).queries,plan.queries.slice(0,1));
 assert.ok(!planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:6}).queries.some(r=>/Shared Alias| Game |English|40/.test(r.query)));
 assert.throws(()=>planCatalogueDiscovery(game,{maxQueries:7}),/invalid_discovery_plan/);
 assert.equal(planCatalogueDiscovery({...game,title:"x".repeat(101),aliases:[]}).status,"NO_SAFE_QUERY");
 assert.equal(planCatalogueDiscovery({...game,title:"ゲーム",aliases:[]}).status,"PLANNED");
});
test("all catalogue entries produce bounded plans or explicit no-safe-query status",async()=>{
 const doc=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
 const aliases=JSON.parse(await readFile(new URL("../catalogue/search-aliases.json",import.meta.url),"utf8"));
 const index=buildCatalogueSearchIndex(doc,aliases.aliases||{},aliases.suppressAliases||{});
 const full=createCatalogueIdentityResolver(index);
 const counts={planned:0,noSafeQuery:0,maxQueries:0};
 for(const g of index){
  const p=planCatalogueDiscovery(g,{identityResolver:full,maxQueries:4});
  assert.equal(p.catalogueId,g.id);assert.ok(p.queries.length<=4);
  assert.ok(p.queries.every(q=>[...q.query].length<=100));
  assert.equal(new Set(p.queries.map(q=>q.query.toLowerCase())).size,p.queries.length);
  counts[p.status==="PLANNED"?"planned":"noSafeQuery"]++;counts.maxQueries=Math.max(counts.maxQueries,p.queries.length);
 }
 assert.equal(counts.planned+counts.noSafeQuery,index.length);
 assert.ok(counts.planned>5000);
 console.log("Catalogue discovery plan coverage "+JSON.stringify(counts));
});
test("synthetic benchmark measures retrieval separately from classification and exposes remaining gaps",async()=>{
 const report=await runDiscoveryBenchmark();
 const [one,two,four,six]=report.results;
 assert.ok(four.retrieved>one.retrieved);
 assert.ok(six.retrieved>=four.retrieved&&four.retrieved>=two.retrieved);
 assert.ok(six.retrieved<six.expected); // intentional typo not resolved
 assert.ok(six.requests<=report.games*6);
 assert.equal(six.likelyFalse,0);
 assert.equal(six.likelyUnknown,0);
 assert.ok(six.review>0);
 assert.ok(six.endToEndLikelyRecall<six.retrievalRecall);
 console.log("Offline discovery benchmark "+JSON.stringify(report));
});

test("private adaptive PS1 search keeps title variants and adds missing console spelling where budget permits",()=>{
 const g={id:"ps1:moon",title:"Moonlit Circuit",platform:"PS1",aliases:["Night Circuit"]};
 const r=createCatalogueIdentityResolver([g]);
 const plan=planPrivateExpandedQueries(g,{identityResolver:r});
 assert.deepEqual(plan,[null,"Moonlit Circuit PSX","Moonlit Circuit PlayStation","Night Circuit PS1"]);
 assert.deepEqual(planPrivateExpandedQueries(game,{identityResolver:resolver}),[null,"Night Circuit 7 PS1","NC7 PS1","Night Circuit VII PlayStation"]);
 const ps2={...g,id:"ps2:moon",platform:"PS2"};
 const r2=createCatalogueIdentityResolver([ps2]);
 assert.deepEqual(planPrivateExpandedQueries(ps2,{identityResolver:r2}),[null,...planCatalogueDiscovery(ps2,{identityResolver:r2}).queries.filter(q=>q.reason!=="canonical").map(q=>q.query)]);
});

test("private short-name retrieval needs a unique canonical title and never establishes listing identity",()=>{
 for(const [title,platform,alternate] of [["D2","Dreamcast","D2 Sega Dreamcast"],["X2","PS1","X2 PlayStation"],["Vs.","PS1","Vs PSX"]]){
  const game={id:"fixture:short",title,platform,aliases:[]};
  const identityResolver=createCatalogueIdentityResolver([game]);
  const plan=planPrivateExpandedQueries(game,{identityResolver});
  assert.equal(plan[0],null);
  assert.ok(plan.includes(alternate));
  assert.ok(plan.length<=4);
  assert.equal(identityResolver.resolveTitle(title+" "+platform+" PAL CIB",platform,{privateEvidence:true}).status,"NONE");
  assert.deepEqual(planPrivateExpandedQueries(game),[]);
  const duplicate=createCatalogueIdentityResolver([game,{...game,id:"fixture:other"}]);
  assert.deepEqual(planPrivateExpandedQueries(game,{identityResolver:duplicate}),[]);
  assert.deepEqual(planPrivateExpandedQueries({...game,title:"X+"},{identityResolver}),[]);
 }
});

test("private discovery shortens verified aliases while retaining console and numeral coverage",()=>{
 const g={id:"ps2:race",title:"Night Circuit 2: Final Lap",platform:"PS2",aliases:["NC2","Night Circuit 2"]};
 const plan=(record,others=[])=>planPrivateExpandedQueries(record,{identityResolver:createCatalogueIdentityResolver([record,...others])});
 assert.deepEqual(plan(g),[null,"Night Circuit II PlayStation 2","NC2 PS2","Night Circuit 2 PS2"]);
 assert.deepEqual(plan({...g,aliases:["Night Circuit 2"]}),[null,"Night Circuit II PS2","Night Circuit 2 PS2","Night Circuit 2 PlayStation 2"]);
 const baseline=plan({...g,aliases:["NC2"]});
 assert.ok(baseline.includes("Night Circuit II Final Lap PS2"));
 assert.deepEqual(plan(g,[{...g,id:"ps2:other",title:"Night Circuit II: Rival",aliases:["Night Circuit II"]}]),baseline);
 assert.deepEqual(plan({...g,aliases:["NC2","Night Circuit"]}),baseline);
});

test("private expansion prefers known regional names to dated forms and refuses shared aliases",()=>{
 const g={id:"ps1:night",title:"Night Circuit 2",platform:"PS1",aliases:["1998 Night Circuit 2","Rennspiel 2","NC2"]};
 const plan=(record,others=[])=>planPrivateExpandedQueries(record,{identityResolver:createCatalogueIdentityResolver([record,...others])});
 assert.deepEqual(plan(g),[null,"Night Circuit II PS1","Rennspiel 2 PS1","Night Circuit 2 PlayStation"]);
 const rival={...g,id:"ps1:rival",title:"Another Race",aliases:["Rennspiel 2"]};
 assert.ok(plan(g,[rival]).includes("NC2 PS1"));
 assert.ok(!plan(g,[rival]).includes("Rennspiel 2 PS1"));
 assert.ok(plan({...g,aliases:[g.aliases[0]]}).includes("1998 Night Circuit 2 PS1"));
 const dc={id:"dc:night",title:"Night Circuit Racing",platform:"Dreamcast",aliases:["Deluxe Night Circuit Racing","NDR","NCR","Night Drive Racing"]};
 assert.deepEqual(plan(dc),[null,"NCR Dreamcast","Night Circuit Racing Sega Dreamcast","Night Drive Racing Dreamcast"]);
});
