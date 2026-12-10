import test from "node:test";
import assert from "node:assert/strict";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {newPagePressure,addPagePressure,assertPagePressure} from "../scripts/discovery-page-pressure.mjs";
test("synthetic page pressure is reproducible, bounded and deduplicated on paired inventory",()=>{
 const game={id:"ps1:moon",title:"Moonlit Circuit",platform:"PS1",aliases:["Night Circuit"],coverage:"BASE_ONLY"};
 const resolver=createCatalogueIdentityResolver([game]);
 const fixtures=[
 {expected:"LIKELY_MATCH",kind:"canonical",row:{title:"Moonlit Circuit PS1 PAL CIB English cover"}},
 {expected:"LIKELY_MATCH",kind:"alias_short",row:{title:"Night Circuit PS1 PAL CIB English cover"}},
 ...Array.from({length:12},(_,i)=>({expected:"EXCLUDED",kind:"decoy",row:{title:"Moonlit Circuit PS1 case only "+i}}))
 ];
 const run=()=>{const r=newPagePressure();addPagePressure(r,game,fixtures,resolver);assertPagePressure(r,1);return r;};
 const a=run();assert.deepEqual(a,run());
 for(const strategies of Object.values(a.scenarios)){
  assert.ok(strategies.current.pagesTruncated>0);
  for(const m of Object.values(strategies)){
   assert.ok(m.queries<=4);assert.ok(m.returnedRows<=80);
   assert.ok(m.retrievedPositive<=m.positive);
   assert.equal(m.returnedRows,m.retrievedPositive+m.retrievedNegative+m.duplicates);
  }
 }
 assert.ok(a.scenarios.decoy_heavy.current.negative>a.scenarios.mixed.current.negative);
});
