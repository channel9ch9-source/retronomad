import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
import {publicCatalogueArtwork,validateCatalogueGame} from "../shared/catalogue-core.js";
const source=await readFile(new URL("../hero-artwork.js",import.meta.url),"utf8");
function harness(config={}){
 const nodes=new Map();
 function get(id){if(!nodes.has(id))nodes.set(id,{hidden:true,textContent:"",alt:"",removeAttribute(k){delete this[k];}});return nodes.get(id);}
 const window={location:{origin:"http://127.0.0.1:8789"},APP_CONFIG:{catalogueArtworkEnabled:true,...config}};
 vm.runInNewContext(source,{window,URL});
 const api=window.GrailRavenHeroArtwork.create({getElementById:get});
 return {api,get,window};
}
const game={id:"ps1:test",title:"Example Game",platform:"PS1",aliases:[],provenance:[],artwork:{kind:"COVER",rightsStatus:"APPROVED",assetUrl:"https://example.invalid/cover.jpg",source:"Test provider",attribution:"Test credit",backdropAllowed:true}};
test("approved cover and permitted backdrop load separately with visible attribution",()=>{
 const h=harness();h.api.show(game);
 assert.equal(h.get("heroArtImage").hidden,true);
 h.get("heroArtImage").onload();
 assert.equal(h.get("heroArtImage").hidden,false);
 assert.equal(h.get("heroArtTitle").hidden,true);
 assert.equal(h.get("heroArtworkCredit").textContent,"Test credit");
 h.get("heroBackdropImage").onload();assert.equal(h.get("heroBackdropImage").hidden,false);
 h.api.show(null,"Unknown title");
 assert.equal(h.get("heroArtImage").src,undefined);
 assert.equal(h.get("heroBackdropImage").src,undefined);
 assert.equal(h.get("heroArtTitle").textContent,"Unknown title");
});
test("disabled, pending, unsafe and fixture artwork cannot load without matching gate",()=>{
 for(const [config,art] of [[{catalogueArtworkEnabled:false},game.artwork],[{}, {...game.artwork,rightsStatus:"PENDING"}],[{}, {...game.artwork,assetUrl:"javascript:alert(1)"}],[{}, {...game.artwork,kind:"DESIGN_FIXTURE"}]]){
  const h=harness(config);h.api.show({...game,artwork:art});
  assert.equal(h.get("heroArtImage").src,undefined);
 }
 const h=harness({artworkFixture:true});h.api.show({...game,artwork:{...game.artwork,kind:"DESIGN_FIXTURE",assetUrl:"/__artwork_demo/test.svg"}});
 h.get("heroArtImage").onload();assert.match(h.get("heroArtworkCredit").textContent,/not official/);
});
test("failed cover restores placeholder and outdated callbacks do not override new selection",()=>{
 const h=harness();h.api.show(game);
 const stale=h.get("heroArtImage").onerror;
 h.api.show({...game,title:"New selection",artwork:{...game.artwork,backdropAllowed:false}});
 stale();h.get("heroArtImage").onload();
 assert.equal(h.get("heroArtImage").hidden,false);
 assert.equal(h.get("heroBackdropImage").src,undefined);
 h.get("heroArtImage").onerror();
 assert.equal(h.get("heroArtTitle").hidden,false);
 assert.equal(h.get("heroArtTitle").textContent,"New selection");
});
test("catalogue index preserves explicit backdrop permission and rejects private fixtures",()=>{
 assert.equal(publicCatalogueArtwork(game,{includeArtwork:false}),null);
 assert.equal(publicCatalogueArtwork(game,{includeArtwork:true}).backdropAllowed,true);
 const art={...game.artwork,backdropUrl:"https://example.invalid/hero.jpg",backdropAllowed:false};
 assert.ok(validateCatalogueGame({...game,artwork:art}).some(e=>e.includes("backdrop")));
 assert.ok(validateCatalogueGame({...game,artwork:{...game.artwork,kind:"DESIGN_FIXTURE"}}).some(e=>e.includes("fixtures")));
});
