import test from "node:test";
import assert from "node:assert/strict";
import {handlePrivateEbaySearch,loadPrivatePilotReference,PRIVATE_EBAY_SEARCH_PATH} from "../backend/ebay-private-worker.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {PSXPAL_PILOT_DOCUMENT} from "../backend/psxpal-pilot-document.js";
const game={id:"ps1:final-fantasy-vii",title:"Final Fantasy VII",platform:"PS1",coverage:"BASE_ONLY",aliases:[]};
const resolver=createCatalogueIdentityResolver([game]);
const origin="https://grailraven.com",target={catalogueId:game.id,game:game.title,platform:game.platform,releasePreference:"pal-compatible",editionPreference:"any",completeness:"any",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true};
const barcode=PSXPAL_PILOT_DOCUMENT.variants[0].identifiers[0].value;
const env={PUBLIC_BRAND_DOMAIN:"grailraven.com",EBAY_PRIVATE_SEARCH_ENABLED:"true",EBAY_PRIVATE_OWNER_EMAIL:"owner@example.com",DB:{}};
const req=(body=target)=>new Request(origin+PRIVATE_EBAY_SEARCH_PATH,{method:"POST",headers:{origin,"content-type":"application/json","x-grailraven-preview":"1"},body:JSON.stringify(body)});
test("pilot is off by default and resolves only the two actual source records",()=>{
 assert.equal(loadPrivatePilotReference({},resolver),undefined);
 assert.equal(loadPrivatePilotReference({PSXPAL_PRIVATE_PILOT_ENABLED:"false"},resolver),undefined);
 const index=loadPrivatePilotReference({PSXPAL_PRIVATE_PILOT_ENABLED:"true"},resolver);
 assert.equal(index.size,2);
 for(const v of PSXPAL_PILOT_DOCUMENT.variants){
  const result=index.lookup({catalogueId:game.id,platform:game.platform,identifiers:v.identifiers});
  assert.equal(result.status,"PACKAGING_REFERENCE");
  assert.deepEqual(result.attributes,{});
 }
 assert.throws(()=>loadPrivatePilotReference({PSXPAL_PRIVATE_PILOT_ENABLED:"true"},createCatalogueIdentityResolver([{id:"ps1:other-fixture",title:"Other Fixture Game",platform:"PS1",coverage:"BASE_ONLY",aliases:[]}])),/invalid_release_reference_identity/);
});
test("owner-only worker pilot provides advisory barcode status without promotion or extra outbound requests",async()=>{
 let calls=0,reservations=0,loads=0;
 const options={loadSession:async()=>({emailNorm:"owner@example.com"}),loadCatalogue:async()=>{loads++;return resolver;},clientFactory:()=>({search:async()=>{calls++;return {rows:[{source:"ebay",externalId:"v1|123456789012|0",title:"Final Fantasy VII PS1 PAL Platinum CIB",itemSpecifics:{ean:[barcode]}}]};}}),budgetFactory:()=>({reserve:async()=>{reservations++;return true;}})};
 const enabled={...env,PSXPAL_PRIVATE_PILOT_ENABLED:"true"};
 const denied=await handlePrivateEbaySearch(req(),enabled,{...options,loadSession:async()=>({emailNorm:"other@example.com"})});
 assert.equal(denied.status,404);assert.equal(loads,0);assert.equal(calls,0);
 const off=await handlePrivateEbaySearch(req(),env,options);
 assert.equal(off.status,200);assert.equal((await off.json()).candidates[0].releaseReference,undefined);
 const on=await handlePrivateEbaySearch(req(),enabled,options);
 assert.equal(on.status,200);assert.equal(on.headers.get("cache-control"),"private, no-store");
 const candidate=(await on.json()).candidates[0];
 assert.equal(candidate.releaseReference.status,"PACKAGING_REFERENCE");
 assert.equal(candidate.releaseReference.copyVerified,false);
 assert.equal(candidate.tier,"NEEDS_REVIEW");
 assert.ok(!JSON.stringify(candidate.releaseReference).includes(barcode));
 assert.equal(calls,2);assert.equal(reservations,2);
});
