// Offline benchmark: independently authored synthetic inventory, NOT eBay
// search behaviour, training data, marketplace recall, or a production forecast.
import {planCatalogueDiscovery} from "../backend/catalogue-query-planner.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {searchEbayCandidates} from "../backend/ebay-browse-provider.js";
const games=[
 {id:"ps1:tekken-3",title:"Tekken 3",platform:"PS1",aliases:["Tekken III"],coverage:"PALSCOUT_DEEP"},
 {id:"ps1:tekken-2",title:"Tekken 2",platform:"PS1",aliases:[],coverage:"BASE_ONLY"},
 {id:"ps2:ico",title:"ICO",platform:"PS2",aliases:[],coverage:"PALSCOUT_DEEP"},
 {id:"dreamcast:rez",title:"Rez",platform:"Dreamcast",aliases:[],coverage:"PALSCOUT_DEEP"},
 {id:"dreamcast:moonlit-circuit",title:"Moonlit Circuit II",platform:"Dreamcast",aliases:["Night Circuit Two"],coverage:"BASE_ONLY"},
 {id:"dreamcast:moonlit-circuit-3",title:"Moonlit Circuit III",platform:"Dreamcast",aliases:[],coverage:"BASE_ONLY"}
];
const inventory=[
 ["ps1:tekken-3","Tekken 3 PS1 PAL CIB English manual",true],
 ["ps1:tekken-3","Tekken III PS1 PAL CIB English manual",true],
 ["ps1:tekken-3","Tekken 3 PlayStation PAL CIB English manual",true],
 ["ps1:tekken-3","Tekken 3 PSX PAL CIB English manual",true],
 ["ps1:tekken-3","Tekken 3 PS1 PAL case only",false],
 ["ps1:tekken-3","Tekken 3 PS1 PAL CIB German manual",false],
 ["ps1:tekken-2","Tekken 2 PS1 PAL CIB English manual",true],
 ["ps2:ico","ICO PS2 PAL CIB English manual",true],
 ["ps2:ico","ICO PlayStation 2 PAL CIB English manual",true],
 ["ps2:ico","ICO PS2 PAL manual only",false],
 ["ps2:ico","ICO PS2 PAL CIB",null],
 ["dreamcast:rez","Rez Sega Dreamcast PAL CIB English manual",true],
 ["dreamcast:rez","Rez Dreamcast NTSC-J CIB English manual",false],
 ["dreamcast:moonlit-circuit","Moonlit Circuit II Dreamcast PAL CIB English manual",true],
 ["dreamcast:moonlit-circuit","Moonlit Circuit 2 Dreamcast PAL CIB English manual",true],
 ["dreamcast:moonlit-circuit","Night Circuit Two Dreamcast PAL CIB English manual",true],
 ["dreamcast:moonlit-circuit","Moonlit Circut II Dreamcast PAL CIB English manual",true],
 ["dreamcast:moonlit-circuit-3","Moonlit Circuit III Dreamcast PAL CIB English manual",true]
].map(([gameId,title,eligible],i)=>({id:"fixture-"+i,gameId,title,eligible}));
const resolver=createCatalogueIdentityResolver(games);
const tokens=text=>String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const matches=(query,title)=>{const set=new Set(tokens(title));return tokens(query).every(t=>set.has(t));};
const ratio=(n,d)=>d?Number((n/d).toFixed(4)):null;
export async function benchmarkDiscovery(maxQueries){
 let expected=0,retrieved=0,requests=0,uniqueRows=0,likelyTrue=0,likelyFalse=0,likelyUnknown=0,review=0,excluded=0;
 const byPlatform={};
 for(const game of games){
  const plan=planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries});
  const seen=new Map();
  for(const q of plan.queries){requests++;for(const r of inventory)if(matches(q.query,r.title))seen.set(r.id,r);}
  const wanted=inventory.filter(r=>r.gameId===game.id&&r.eligible===true);
  const found=wanted.filter(r=>seen.has(r.id)).length;
  expected+=wanted.length;retrieved+=found;uniqueRows+=seen.size;
  const p=byPlatform[game.platform]??={expected:0,retrieved:0,requests:0};p.expected+=wanted.length;p.retrieved+=found;p.requests+=plan.queries.length;
  const target={catalogueId:game.id,game:game.title,platform:game.platform,releasePreference:"pal-compatible",editionPreference:"any",completeness:"loose-ok",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true};
  const result=await searchEbayCandidates(target,{identityResolver:resolver,client:{search:async()=>({total:seen.size,rows:[...seen.values()].map(r=>({source:"fixture",externalId:r.id,title:r.title}))})}});
  for(const r of result.rows){
   const truth=seen.get(r.externalId);
   if(r.presentation.tier==="LIKELY_MATCH"){
    if(truth.gameId!==game.id||truth.eligible===false)likelyFalse++;
    else if(truth.eligible===null)likelyUnknown++;
    else likelyTrue++;
   }else if(r.presentation.tier==="NEEDS_REVIEW")review++;else excluded++;
  }
 }
 return {maxQueries,requests,expected,retrieved,uniqueRows,retrievalRecall:ratio(retrieved,expected),likelyTrue,likelyFalse,likelyUnknown,likelyPrecisionKnown:ratio(likelyTrue,likelyTrue+likelyFalse),endToEndLikelyRecall:ratio(likelyTrue,expected),review,excluded,byPlatform};
}
export async function runDiscoveryBenchmark(){return {scope:"synthetic literal-token retrieval; not live provider recall",games:games.length,inventory:inventory.length,results:await Promise.all([1,2,4,6].map(benchmarkDiscovery))};}
