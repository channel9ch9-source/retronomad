// Full catalogue synthetic benchmark. No provider/network, no live listings,
// no persistence or monitoring. Generated claims are not real release facts.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {performance} from "node:perf_hooks";
import {buildCatalogueSearchIndex,normalizeCatalogueTitle} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {planCatalogueDiscovery} from "../backend/catalogue-query-planner.js";
import {searchEbayCandidates} from "../backend/ebay-browse-provider.js";
import {newComparison,addComparison} from "./discovery-budget-comparison.mjs";
import {newPagePressure,addPagePressure,assertPagePressure} from "./discovery-page-pressure.mjs";

const tokenSet=s=>new Set(normalizeCatalogueTitle(s).split(" ").filter(Boolean));
// Explicit toy retrieval model: all query tokens must occur in title.
// Does not model eBay ranking, synonym behavior, paging or result inventory.
function simulatedHit(query,title){
 const tokens=tokenSet(title);
 return [...tokenSet(query)].every(t=>tokens.has(t));
}
const consoleAliases={PS1:"PSX",PS2:"PlayStation 2",Dreamcast:"Sega Dreamcast"};
const wrongConsole={PS1:"PS2",PS2:"PS1",Dreamcast:"PS2"};
const numeral={II:"2",III:"3",IV:"4",V:"5",VI:"6",VII:"7",VIII:"8",IX:"9",X:"10",XI:"11",XII:"12"};
const inverted=Object.fromEntries(Object.entries(numeral).map(([a,b])=>[b,a]));
const alterNumeral=s=>s.replace(/\b(?:II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|[2-9]|10|11|12)\b/i,m=>numeral[m.toUpperCase()]||inverted[m]||m);
export function fixtureSet(game,resolver){
 const {title,platform}=game;
 const full=title+" "+platform;
 const t=(kind,title,expected,description="",extra={})=>({kind,expected,row:{source:"ebay",title,description,...extra}});
 const rows=[
  t("canonical",full+" PAL CIB English cover","LIKELY_MATCH"),
  t("console_synonym",title+" "+consoleAliases[platform]+" PAL CIB English cover","LIKELY_MATCH"),
  t("multilingual",full+" PAL CIB English & German cover","LIKELY_MATCH"),
  t("component_list",full+" PAL English cover","LIKELY_MATCH","Includes disc, case and manual."),
  t("unknown_region",full+" CIB English cover","NEEDS_REVIEW"),
  t("game_language_only",full+" PAL CIB English game","NEEDS_REVIEW"),
  t("conflicting_region",full+" PAL CIB English cover","NEEDS_REVIEW","NTSC-J version"),
  t("ntsc",full+" NTSC-J CIB English cover","EXCLUDED"),
  t("wrong_platform",title+" "+wrongConsole[platform]+" PAL CIB English cover","EXCLUDED"),
  t("missing_disc",full+" PAL CIB English cover","EXCLUDED","Missing disc 2"),
  t("manual_only",full+" PAL English manual only","EXCLUDED"),
  t("no_manual",full+" PAL English cover no manual","EXCLUDED"),
  t("disc_only",full+" PAL disc only","EXCLUDED"),
  t("nonenglish_cover",full+" PAL CIB German cover","EXCLUDED"),
  t("over_budget",full+" PAL CIB English cover","EXCLUDED","",{itemPrice:60,currency:"GBP"})
 ];
 const aliases=game.aliases.filter(a=>normalizeCatalogueTitle(a)!==normalizeCatalogueTitle(title)&&resolver.resolveTarget({game:a,platform})?.id===game.id).sort((a,b)=>a.length-b.length||a.localeCompare(b));
 for(const [kind,alias] of [["alias_short",aliases[0]],["alias_long",aliases[aliases.length-1]]]){
  if(alias&&(kind==="alias_short"||alias!==aliases[0]))rows.push(t(kind,alias+" "+platform+" PAL CIB English cover","LIKELY_MATCH"));
 }
 const num=alterNumeral(title);
 if(num!==title)rows.push(t("numeral",num+" "+platform+" PAL CIB English cover","LIKELY_MATCH"));
 // Physical-copy data is fabricated to exercise claims only. No assertion
 // that the canonical game ever had a retail/PAL/English release.
 return rows;
}
const metric=()=>({cases:0,exact:0,likely:0,review:0,excluded:0,falseLikely:0,positiveExcluded:0,identityCorrect:0,identityAmbiguous:0,identityNone:0,identityWrong:0});
const discoveryMetric=()=>({cases:0,baselineHit:0,expandedHit:0,expandedOnly:0,missed:0});
const add=(m,expected,row,game)=>{
 m.cases++;const tier=row.presentation.tier;
 if(tier===expected)m.exact++;
 if(tier==="LIKELY_MATCH"){m.likely++;if(expected!=="LIKELY_MATCH")m.falseLikely++;}
 if(tier==="NEEDS_REVIEW")m.review++;
 if(tier==="EXCLUDED"){m.excluded++;if(expected==="LIKELY_MATCH")m.positiveExcluded++;}
 const id=row.classification.catalogueIdentity;
 if(id?.status==="UNIQUE"){if(id.id===game.id)m.identityCorrect++;else m.identityWrong++;}
 else if(id?.status==="AMBIGUOUS")m.identityAmbiguous++;
 else m.identityNone++;
 assert.notEqual(row.match.state,"MATCH","seller-only fixture must not become verified match");
};
const doc=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
const aliases=JSON.parse(await readFile(new URL("../catalogue/search-aliases.json",import.meta.url),"utf8"));
const index=buildCatalogueSearchIndex(doc,aliases.aliases||{},aliases.suppressAliases||{});
const resolver=createCatalogueIdentityResolver(index);
// Diagnostic-only literal title map. Unlike the matcher, never equate
// Roman numerals and Arabic numbers here. A distinct canonical title that
// exactly matches a fabricated variation is a fixture-label conflict, not
// evidence that the matcher must accept the originally selected game.
const literalKey=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
const literalTitles=new Map();
for(const g of index){
 const key=g.platform+"|"+literalKey(g.title);
 if(!literalTitles.has(key))literalTitles.set(key,[]);
 literalTitles.get(key).push(g.id);
}
const audit={positiveExcluded:0,wrongIdentity:0,byKind:{},byReason:{},numeralConflictingCanonical:0,examples:[]};
const bump=(obj,key)=>{obj[key]=(obj[key]||0)+1;};
function auditFailure(f,row,game){
 const id=row.classification.catalogueIdentity;
 const excluded=f.expected==="LIKELY_MATCH"&&row.presentation.tier==="EXCLUDED";
 const wrong=id?.status==="UNIQUE"&&id.id!==game.id;
 if(!excluded&&!wrong)return;
 if(excluded)audit.positiveExcluded++;
 if(wrong)audit.wrongIdentity++;
 const kind=audit.byKind[f.kind]??={positiveExcluded:0,wrongIdentity:0};
 if(excluded)kind.positiveExcluded++;
 if(wrong)kind.wrongIdentity++;
 const reasons=[...new Set(row.match.reasons||[])];
 for(const reason of reasons)bump(audit.byReason,reason);
 const collisions=f.kind==="numeral"?(literalTitles.get(game.platform+"|"+literalKey(alterNumeral(game.title)))||[]).filter(x=>x!==game.id):[];
 if(collisions.length)audit.numeralConflictingCanonical++;
 audit.examples.push({game:game.title,platform:game.platform,kind:f.kind,title:f.row.title,expected:f.expected,actual:row.presentation.tier,
  identity:id?.status||"NONE",resolvedTitle:id?.title||null,resolvedId:id?.id||null,expectedId:game.id,
  positiveExcluded:excluded,wrongIdentity:wrong,numeralConflictingCanonicalIds:collisions,
  itemType:row.classification.itemType||null,completeness:row.classification.completeness||null,reasons});
}
const report={catalogueGames:index.length,gamesEvaluated:0,invalidTargetGames:0,platforms:{},groups:{},all:metric(),
 discovery:{gamesPlanned:0,gamesNoSafeQuery:0,queries:0,all:discoveryMetric(),groups:{}},
 failureExamples:[],scope:"SYNTHETIC_CLAIM_AND_TOKEN_RETRIEVAL_ONLY"};
const comparison=newComparison();
const pagePressure=newPagePressure();
const start=performance.now();
let fixtureId=0;
for(const game of index){
 const platform=report.platforms[game.platform]??={games:0,evaluated:0,matching:metric(),discovery:discoveryMetric()};
 platform.games++;
 const target={catalogueId:game.id,game:game.title,platform:game.platform,
  releasePreference:"pal-compatible",editionPreference:"any",completeness:"cib",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true,maxDeliveredGbp:50};
 const fixtures=fixtureSet(game,resolver);
 addComparison(comparison,game,fixtures,resolver,simulatedHit);
 addPagePressure(pagePressure,game,fixtures,resolver);
 // Normal positive samples have a confirmed synthetic delivered total so
 // the price filter doesn't mask language, identity or completeness tests.
 for(const f of fixtures){
  f.row.externalId="fixture-"+(++fixtureId);
  if(f.kind!=="over_budget"){f.row.deliveredGbp=20;f.row.currency="GBP";f.row.itemPrice=20;}
 }
 const plan=planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:4});
 if(plan.queries.length)report.discovery.gamesPlanned++;else report.discovery.gamesNoSafeQuery++;
 const baseline=game.title+" "+game.platform;
 // Mirror expandedPrivateDiscovery's baseline + at most three noncanonical queries.
 const queries=plan.queries.length?[baseline,...plan.queries.filter(q=>q.reason!=="canonical").map(q=>q.query)].slice(0,4):[];
 report.discovery.queries+=queries.length;
 for(const f of fixtures.filter(f=>f.expected==="LIKELY_MATCH")){
  const a=simulatedHit(baseline,f.row.title),b=queries.some(q=>simulatedHit(q,f.row.title));
  const group=report.discovery.groups[f.kind]??=discoveryMetric();
  for(const m of [group,platform.discovery,report.discovery.all]){
   m.cases++;if(a)m.baselineHit++;if(b)m.expandedHit++;if(b&&!a)m.expandedOnly++;if(!b)m.missed++;
  }
 }
 if(game.title.length>120||game.id.length>200||!resolver.resolveTarget(target)){
  report.invalidTargetGames++;continue;
 }
 const {rows}=await searchEbayCandidates(target,{identityResolver:resolver,privateEvidence:true,
  client:{search:async()=>({rows:fixtures.map(f=>f.row),total:fixtures.length})}});
 assert.equal(rows.length,fixtures.length);
 const byId=new Map(rows.map(r=>[r.externalId,r]));
 report.gamesEvaluated++;platform.evaluated++;
 for(const f of fixtures){
  const row=byId.get(f.row.externalId);
  assert.ok(row,"fixture missing from matcher output");
  const group=report.groups[f.kind]??=metric();
  for(const m of [group,platform.matching,report.all])add(m,f.expected,row,game);
  auditFailure(f,row,game);
  if(row.presentation.tier!==f.expected&&report.failureExamples.length<120){
   // No actual listings; only catalogue identity and fixed synthetic category.
   report.failureExamples.push({game:game.title,platform:game.platform,kind:f.kind,expected:f.expected,actual:row.presentation.tier,
     identity:row.classification.catalogueIdentity?.status||"NONE",reasons:row.presentation.cautions.slice(0,4)});
  }
 }
}
report.elapsedSeconds=Number(((performance.now()-start)/1000).toFixed(2));
assert.equal(report.gamesEvaluated+report.invalidTargetGames,report.catalogueGames);
assert.equal(report.all.likely+report.all.review+report.all.excluded,report.all.cases);
assert.equal(report.discovery.gamesPlanned+report.discovery.gamesNoSafeQuery,report.catalogueGames);
assert.equal(audit.positiveExcluded,report.all.positiveExcluded);
assert.equal(audit.wrongIdentity,report.all.identityWrong);
report.failureAudit=audit;
assert.equal(comparison.plans.current.games,report.catalogueGames);
assert.equal(comparison.plans.current.queries,report.discovery.queries);
for(const m of Object.values(comparison.plans)){
 assert.equal(m.games,report.catalogueGames);
 assert.equal(m.positive,comparison.plans.current.positive);
 assert.equal(m.negative,comparison.plans.current.negative);
 assert.ok(m.queries<=m.games*4);
}
report.discoveryComparison=comparison;
assertPagePressure(pagePressure,report.catalogueGames);
report.pagePressure=pagePressure;
console.log(JSON.stringify(report,null,2));
