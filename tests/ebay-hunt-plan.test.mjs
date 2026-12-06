import test from "node:test";
import assert from "node:assert/strict";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {planEbayHuntChecks} from "../backend/ebay-hunt-plan.js";
const games=[{id:"ps1:fiction",title:"Fictional Game",platform:"PS1",aliases:["Fiction"],coverage:"BASE_ONLY"},{id:"ps2:fiction",title:"Fictional Game",platform:"PS2",aliases:[],coverage:"BASE_ONLY"}];
const identityResolver=createCatalogueIdentityResolver(games),now=new Date("2026-12-06T10:00:00Z");
const target={catalogueId:games[0].id,game:games[0].title,platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true,compatibility:"UK_EU_PAL"};
const hunt=(id,patch={})=>({id,status:"ACTIVE",alertRequested:true,target:{...target},...patch});
test("hunts share only a canonical game/platform query while keeping individual requirements",()=>{
 const a=hunt("a"),b=hunt("b",{target:{...target,game:"Fiction",editionPreference:"budget-ok",completeness:"loose-ok"}});
 const c=hunt("c",{target:{...target,catalogueId:games[1].id,platform:"PS2"}});
 const result=planEbayHuntChecks([a,b,c],{identityResolver,now});
 assert.equal(result.groups.length,2);assert.equal(result.groups[0].hunts.length,2);
 assert.equal(result.groups[0].query.game,"Fictional Game");
 assert.equal(result.groups[0].hunts[1].target.completeness,"loose-ok");
 assert.equal(result.groups[0].hunts[0].target.completeness,"cib");
});
test("only valid opted-in due hunts are planned and work is bounded",()=>{
 const result=planEbayHuntChecks([hunt("a"),hunt("b",{status:"PAUSED"}),hunt("c",{alertRequested:false}),hunt("d",{nextCheckAt:"2027-01-01"}),hunt("e",{target:{...target,catalogueId:"wrong"}}),hunt("f",{target:{...target,compatibility:"US_NTSC_U"}}),hunt("g",{target:{...target,catalogueId:games[1].id,platform:"PS2"}})],{identityResolver,now,maxGroups:1});
 assert.equal(result.groups.length,1);assert.equal(result.groups[0].hunts.length,1);
 assert.deepEqual(result.skipped,{notDue:3,invalid:2,deferred:1});
});
