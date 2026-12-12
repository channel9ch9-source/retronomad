import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";

const page=await readFile(new URL("../search.html",import.meta.url),"utf8");

test("Search provides one visible explicit listing action without automatic provider lookups",()=>{
 assert.equal((page.match(/id="searchBtn"/g)||[]).length,1);
 assert.match(page,/<button id="searchBtn" class="v2-search-submit" type="button">Search listings<\/button>/);
 assert.doesNotMatch(page,/<button id="searchBtn" class="gr-hidden"/);
 assert.match(page,/addEventListener\("click",\(\)=>runSearch\(\{liveEbay:true\}\)\)/);
 assert.match(page,/if\(options\.liveEbay===true\)\{await window\.GrailRavenEbayPreview\.run\(t,status\);\}/);
 assert.match(page,/if\(button\.disabled\)return;/);
 assert.match(page,/button\.disabled=true;[\s\S]*?finally\{\s*button\.disabled=false;/);
 assert.match(page,/id="searchStatus"[^>]*role="status" aria-live="polite"/);
});

test("Search invalidates an existing selection when platform and relevant filters change",()=>{
 assert.match(page,/platformButtons\.forEach\(button=>button\.addEventListener\("click",[\s\S]*?setSelectedPlatform\(button\.dataset\.platform\);\s*markResultsNeedRefresh\(\);/);
 assert.match(page,/const changed=\(\)=>\{syncLegacyFields\(\);resetSaveButtonLabel\(\);markResultsNeedRefresh\(\);\}/);
 assert.match(page,/id="regionUs" type="checkbox"/);
 assert.match(page,/input\.checked=!input\.checked;sw\.classList\.toggle\("on",input\.checked\);resetSaveButtonLabel\(\);markResultsNeedRefresh\(\);/);
 assert.match(page,/syncLegacyFields\(\);resetSaveButtonLabel\(\);markResultsNeedRefresh\(\);\s*\}\);\s*document\.querySelector\("#mobileFilterButton"\)/);
 assert.match(page,/gameInput\.addEventListener\("input",e=>\{\s*window\.GrailRavenUSMarketplace\?\.stop\(\);/);
});

test("markResultsNeedRefresh clears stale visible offers without automatically querying the provider",()=>{
 const from=page.indexOf("function markResultsNeedRefresh(){");
 const to=page.indexOf("\nconst filterIds=",from);
 assert.ok(from>0&&to>from);
 const fn=page.slice(from,to);
 assert.doesNotMatch(fn,/\.run\(|fetch\(|runSearch\(/);
 let stops=0,clears=0;
 const panel={hidden:false};
 const listings={childElementCount:1,replaceChildren(){clears++;this.childElementCount=0;}};
 const demo={style:{display:""}};
 const banner={hidden:false};
 const note={textContent:""};
 const status={textContent:""};
 const save={disabled:false};
 const refs=new Map([
  ["#catalogueSelection",panel],["#liveResults",listings],
  ["#demoResults",demo],["#demoBanner",banner],["#resultNote",note],
  ["#searchStatus",status],["#saveBtn",save]
 ]);
 const heading={textContent:""};
 const window={currentTarget:{game:"Suikoden II"},GrailRavenUSMarketplace:{stop(){stops++;}}};
 const document={querySelector(selector){return refs.get(selector)??null;}};
 const ctx={window,document,resultsHeading:heading};
 vm.runInNewContext(fn+"\nmarkResultsNeedRefresh();",ctx,{timeout:1500});
 assert.equal(panel.hidden,true);
 assert.equal(listings.childElementCount,0);
 assert.equal(clears,1);
 assert.equal(stops,1);
 assert.equal(demo.style.display,"none");
 assert.equal(banner.hidden,true);
 assert.equal(heading.textContent,"Search settings changed");
 assert.match(note.textContent,/REVIEW-only/);
 assert.match(status.textContent,/Filters changed/);
 assert.equal(save.disabled,true);
 assert.equal(window.currentTarget,null);
 vm.runInNewContext("markResultsNeedRefresh();",ctx,{timeout:1500});
 assert.equal(stops,1);
 assert.equal(clears,1);
});

test("primary action is directly below the platform pills with responsive grid and accessible status",()=>{
 const cluster=page.match(/<div class="v2-search-controls">([\s\S]*?)<\/div>\s*<div id="searchStatus"/);
 assert.ok(cluster,"platform/action cluster must precede the status");
 assert.match(cluster[1],/<div class="v2-platforms"[^>]*>[\s\S]*?<\/div>\s*<button id="searchBtn"/);
 assert.match(page,/\.v2-search-controls\{grid-column:2;grid-row:1 \/ span 2/);
 assert.match(page,/@media\(max-width:900px\)\{\s*\.v2-search-controls\{grid-column:1;grid-row:2/);
 assert.match(page,/\.v2-search-submit\{width:100%;[^}]*min-height:46px/);
 assert.match(page,/\.v2-search-submit:focus-visible\{outline:2px solid/);
});

test("saving and reopening a hunt keeps a blank price blank and restores bundle choices",async()=>{
 const saved=await readFile(new URL("../saved-hunts.js",import.meta.url),"utf8");
 const server=await readFile(new URL("../backend/alerts-worker.js",import.meta.url),"utf8");
 const fields=new Map();
 const document={querySelector(id){
  if(!fields.has(id))fields.set(id,{classList:{toggle(){}}});
  return fields.get(id);
 }};
 const window={};
 const ctx=vm.createContext({window,document});
 vm.runInContext(saved,ctx);
 const sync=vm.runInContext("("+server.slice(server.indexOf("function normaliseTarget("),server.indexOf("function validateIncomingHunt("))+")",ctx);
 const restore=vm.runInContext(page.slice(page.indexOf("function syncLegacyFields("),page.indexOf("function resetSaveButtonLabel("))+"\napplyTargetToVisibleFilters",ctx);
 for(const [price,expected] of [[null,null],[undefined,null],["",null],[0,null],["0",null],[44.5,44.5],[100,100]]){
  const target={game:"Fictional circuit",platform:"PS1",maxDeliveredGbp:price,excludeBundles:false,completeness:"loose-ok"};
  const local=window.RetroNomadSavedHunts.normaliseTarget(target);
  assert.equal(local.maxDeliveredGbp,expected);
  assert.equal(sync(target).maxDeliveredGbp,expected);
  restore(sync(local));
  assert.equal(fields.get("#maxPrice").value,expected===null?"":"£"+expected);
  assert.equal(fields.get("#complete").value,"loose-ok");
  assert.equal(fields.get("#excludeBundles").checked,false);
 }
 for(const releasePreference of ["uk-only","shared-pal","uk-preferred","pal-compatible","europe-pal"]){
  restore({releasePreference});
  assert.equal(fields.get("#release").value,releasePreference);
  assert.equal(fields.get("#ukScope").disabled,["pal-compatible","europe-pal"].includes(releasePreference));
 }
 restore({});
 assert.equal(fields.get("#excludeBundles").checked,true);
 assert.equal((page.match(/id="excludeBundles"/g)||[]).length,1);
});

test("price entry keeps pence, rejects ambiguity and blocks both search and save",()=>{
 const source=page.slice(page.indexOf("function parsePriceLimit("),page.indexOf("function syncLegacyFields("));
 const parse=vm.runInNewContext(source+"\nparsePriceLimit");
 for(const [value,expected] of [["",null],["  ",null],["£39,95",39.95],["£ 39.95",39.95],["12,5",12.5],["0.01",0.01],["999999.99",999999.99]]){
  assert.equal(parse(value),expected);
 }
 for(const value of ["free","-1","£0","$5","39.9.5","£1,000","1000000","1,00.00","12 50","12.999"])assert.ok(Number.isNaN(parse(value)),value);
 assert.match(page,/if\(!validPriceLimit\(\)\)return;\s*const t=buildTarget/);
 assert.match(page,/if\(!validPriceLimit\(\)\)return;\s*const target=buildTarget/);
});
