// Research only. Deterministic synthetic marketplace page pressure.
// Same per-game inventory for all strategies; not eBay ranking or recall.
import {comparePlans,comparisonInventory} from "./discovery-budget-comparison.mjs";
import {planCatalogueDiscovery} from "../backend/catalogue-query-planner.js";
import {normalizeCatalogueTitle} from "../shared/catalogue-core.js";
const consoles={PS1:["PSX","PlayStation"],PS2:["PlayStation 2"],Dreamcast:["Sega Dreamcast"]};
const tokens=s=>new Set(normalizeCatalogueTitle(s).split(" ").filter(Boolean));
const safe=q=>[...q].length<=100&&/^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u.test(q);
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function aliasPriority(game,resolver,plans){
 if(!plans.current.length)return [];
 const baseline=game.title+" "+game.platform;
 const plan=planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:6});
 const aliases=plan.queries.filter(q=>q.reason==="alias").map(q=>q.query);
 const numerals=plan.queries.filter(q=>q.reason==="numeral").map(q=>q.query);
 const aliasConsole=aliases.flatMap(q=>consoles[game.platform].map(c=>q.slice(0,-game.platform.length-1)+" "+c));
 const candidates=[...aliases,...numerals,...aliasConsole,...plans.adaptive.slice(1)];
 const seen=new Set([baseline.toLowerCase()]),out=[baseline];
 for(const q of candidates){if(!safe(q)||seen.has(q.toLowerCase()))continue;seen.add(q.toLowerCase());out.push(q);if(out.length===4)break;}
 return out;
}
const scenarios=[
 {name:"mixed",positiveCopies:2,negativeCopies:3,order:"mixed"},
 {name:"token_relevance",positiveCopies:2,negativeCopies:3,order:"token"},
 {name:"decoy_heavy",positiveCopies:2,negativeCopies:8,order:"mixed"}
];
const names=["current","consoleBalanced","titleOnly","adaptive","aliasPriority"];
const metric=()=>({games:0,queries:0,pagesTruncated:0,positive:0,negative:0,retrievedPositive:0,retrievedNegative:0,returnedRows:0,duplicates:0,groups:{}});
export function newPagePressure(){
 return {scope:"deterministic synthetic per-game inventories and hypothetical rank orders; not live eBay ranking, recall, volume or measured precision",pageSize:20,scenarios:Object.fromEntries(scenarios.map(s=>[s.name,Object.fromEntries(names.map(n=>[n,metric()]))]))};
}
function inventoryFor(game,base,scenario){
 const out=[];
 for(const [i,row] of base.entries()){
  const count=row.eligible?scenario.positiveCopies:scenario.negativeCopies;
  for(let copy=0;copy<count;copy++){
   const id=i+":"+copy;
   out.push({...row,id,tokens:tokens(row.title),order:hash(game.id+"|"+id)});
  }
 }
 return out;
}
export function addPagePressure(report,game,fixtures,resolver){
 const plans=comparePlans(game,resolver);plans.aliasPriority=aliasPriority(game,resolver,plans);
 const base=comparisonInventory(game,fixtures,resolver);
 for(const scenario of scenarios){
  const inventory=inventoryFor(game,base,scenario);
  for(const name of names){
   const m=report.scenarios[scenario.name][name],queries=plans[name],seen=new Set();
   if(queries.length>4)throw Error("query budget exceeded");
   m.games++;m.queries+=queries.length;
   for(const query of queries){
    const qt=[...tokens(query)];
    if(!qt.length)throw Error("empty query");
    const matches=inventory.filter(row=>qt.every(t=>row.tokens.has(t)));
    matches.sort((a,b)=>scenario.order==="token"?((a.tokens.size-b.tokens.size)||a.order-b.order||a.id.localeCompare(b.id)):(a.order-b.order||a.id.localeCompare(b.id)));
    if(matches.length>report.pageSize)m.pagesTruncated++;
    for(const row of matches.slice(0,report.pageSize)){m.returnedRows++;if(seen.has(row.id))m.duplicates++;else seen.add(row.id);}
   }
   for(const row of inventory){
    const g=m.groups[game.platform+"|"+row.kind]??={cases:0,retrieved:0};
    g.cases++;if(seen.has(row.id))g.retrieved++;
    if(row.eligible){m.positive++;if(seen.has(row.id))m.retrievedPositive++;}
    else{m.negative++;if(seen.has(row.id))m.retrievedNegative++;}
   }
  }
 }
}
export function assertPagePressure(report,games){
 for(const plans of Object.values(report.scenarios)){
  for(const m of Object.values(plans)){
   if(m.games!==games||m.queries>games*4||m.returnedRows>m.queries*report.pageSize||
    m.positive!==plans.current.positive||m.negative!==plans.current.negative||
    m.retrievedPositive>m.positive||m.retrievedNegative>m.negative||
    m.returnedRows!==m.retrievedPositive+m.retrievedNegative+m.duplicates)throw Error("page pressure invariant");
  }
 }
}
