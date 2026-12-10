// Research only: compare four-query allocations on the same fabricated
// inventory. Title-only candidates are NOT wired to eBay or a Worker.
import {planCatalogueDiscovery,planPrivateExpandedQueries} from "../backend/catalogue-query-planner.js";
const words=value=>String(value??"").normalize("NFKC").replace(/[’']/g,"").replace(/&/g," and ").replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
const consoles={PS1:["PS1","PSX","PlayStation"],PS2:["PS2","PlayStation 2"],Dreamcast:["Dreamcast","Sega Dreamcast"]};
const safe=q=>[...q].length<=100&&/^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u.test(q);
const unique=values=>[...new Map(values.filter(Boolean).map(q=>[q.toLowerCase(),q])).values()];
export function comparePlans(game,resolver){
 const standard=planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:4});
 const full=planCatalogueDiscovery(game,{identityResolver:resolver,maxQueries:6});
 const baseline=game.title+" "+game.platform;
 const current=standard.queries.length?[baseline,...standard.queries.filter(q=>q.reason!=="canonical").map(q=>q.query)].slice(0,4):[];
 if(!current.length)return {current,consoleBalanced:[],titleOnly:[],adaptive:[]};
 const canonical=words(game.title);
 const nameVariants=full.queries.filter(q=>q.reason==="alias"||q.reason==="numeral").map(q=>q.query.slice(0,-game.platform.length-1));
 const priority=full.queries.filter(q=>q.reason==="alias"||q.reason==="numeral").map(q=>q.query);
 const pack=values=>[baseline,...unique(values.filter(q=>safe(q)&&q.toLowerCase()!==baseline.toLowerCase()))].slice(0,4);
 return {
  current,
  adaptive:planPrivateExpandedQueries(game,{identityResolver:resolver}).map(q=>q??baseline),
  consoleBalanced:pack([...consoles[game.platform].slice(1).map(c=>canonical+" "+c),...priority,...full.queries.filter(q=>q.reason!=="canonical").map(q=>q.query)]),
  titleOnly:pack([canonical,...nameVariants, ...priority])
 };
}
export function comparisonInventory(game,fixtures,resolver){
 const positive=fixtures.filter(f=>f.expected==="LIKELY_MATCH").map(f=>({kind:f.kind,title:f.row.title,eligible:true}));
 // Add alternate console spellings for the canonical title AND an actual
 // uniquely target-resolving alias, not just one spelling per platform.
 const aliases=(game.aliases||[]).filter(a=>typeof a==="string"&&words(a)&&words(a).toLowerCase()!==words(game.title).toLowerCase()&&resolver.resolveTarget({game:a,platform:game.platform})?.id===game.id);
 for(const console of consoles[game.platform].slice(1)){
  positive.push({kind:"extra_console",title:game.title+" "+console+" PAL CIB English cover",eligible:true});
  if(aliases.length)positive.push({kind:"alias_console",title:aliases[0]+" "+console+" PAL CIB English cover",eligible:true});
 }
 const negative=fixtures.filter(f=>f.expected==="EXCLUDED").map(f=>({kind:f.kind,title:f.row.title,eligible:false}));
 negative.push({kind:"other_platform",title:game.title+" Xbox PAL CIB",eligible:false},{kind:"merchandise",title:game.title+" poster",eligible:false},{kind:"other_title",title:game.title+" 99 sequel",eligible:false});
 const seen=new Set();
 return [...positive,...negative].filter(r=>{const k=r.title+"|"+r.eligible;if(seen.has(k))return false;seen.add(k);return true;});
}
const metric=()=>({games:0,queries:0,positive:0,retrievedPositive:0,negative:0,retrievedNegative:0,groups:{}});
export function newComparison(){return {scope:"fabricated per-game token retrieval and decoy exposure, not real search recall or result ranking",plans:{current:metric(),consoleBalanced:metric(),titleOnly:metric(),adaptive:metric()}};}
export function addComparison(report,game,fixtures,resolver,hit){
 const plans=comparePlans(game,resolver),inventory=comparisonInventory(game,fixtures,resolver);
 for(const [name,queries] of Object.entries(plans)){
  if(queries.length>4)throw Error("query budget exceeded");
  const m=report.plans[name];m.games++;m.queries+=queries.length;
  for(const row of inventory){
   const retrieved=queries.some(q=>hit(q,row.title));
   const g=m.groups[game.platform+"|"+row.kind]??={cases:0,retrieved:0};
   g.cases++;if(retrieved)g.retrieved++;
   if(row.eligible){m.positive++;if(retrieved)m.retrievedPositive++;}
   else{m.negative++;if(retrieved)m.retrievedNegative++;}
  }
 }
}
