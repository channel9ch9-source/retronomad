// Offline source-neutral discovery planning. No network, provider data, or
// preference relaxation. A query retrieves candidates; it never proves identity.
const consoles=Object.freeze({PS1:["PS1","PlayStation","PSX"],PS2:["PS2","PlayStation 2"],Dreamcast:["Dreamcast","Sega Dreamcast"]});
const numerals=Object.freeze({II:"2",III:"3",IV:"4",V:"5",VI:"6",VII:"7",VIII:"8",IX:"9",X:"10",XI:"11",XII:"12",XIII:"13",XIV:"14",XV:"15"});
const romans=Object.fromEntries(Object.entries(numerals).map(([a,b])=>[b,a]));
const words=value=>String(value??"").normalize("NFKC").replace(/[’']/g,"").replace(/&/g," and ").replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
const key=value=>words(value).toLowerCase();
const generic=new Set(["game","games","video game","video games","playstation","sony","sega","dreamcast","ps1","ps2","psx","pal","ntsc","demo","complete","original","disc","manual"]);
function usable(value){return value.length>=3&&!generic.has(key(value))&&/\p{L}/u.test(value);}
function numeralVariants(title){
 const tokens=title.split(" "),out=[];
 const arabic=tokens.map(v=>numerals[v]||v).join(" ");
 if(arabic!==title)out.push(arabic);
 // Only standalone small numbers, never digits within a title token or year.
 const roman=tokens.map(v=>romans[v]||v).join(" ");
 if(roman!==title)out.push(roman);
 return out;
}
export function planCatalogueDiscovery(game,{identityResolver,maxQueries=4,maxLength=100,privateExpansion=false}={}){
 if(!game||typeof game.id!=="string"||!game.id||typeof game.title!=="string"||!Object.hasOwn(consoles,game.platform)||!Number.isInteger(maxQueries)||maxQueries<1||maxQueries>6||!Number.isInteger(maxLength)||maxLength<24||maxLength>100)throw Error("invalid_discovery_plan");
 const canonical=words(game.title),platforms=consoles[game.platform];
 const queries=[],seen=new Set();
 const add=(title,console,reason)=>{
  if(!usable(title)||queries.length>=maxQueries)return;
  const query=title+" "+console,k=key(query);
  if([...query].length>maxLength||seen.has(k))return;
  seen.add(k);queries.push({query,reason});
 };
 const aliases=[];
 // Only aliases that uniquely resolve to this game on its own platform.
 // Never guess initialisms, translate names, or use an ambiguous alias as identity.
 if(identityResolver?.resolveTarget){
  for(const raw of (Array.isArray(game.aliases)?game.aliases:[]).slice(0,100)){
   if(typeof raw!=="string"||!usable(words(raw)))continue;
   const resolved=identityResolver.resolveTarget({game:raw,platform:game.platform});
   if(resolved?.id===game.id&&key(raw)!==key(canonical)&&!aliases.some(a=>key(a)===key(raw)))aliases.push(words(raw));
  }
 }
 const ordered=privateExpansion?prioritizeDistinctNames(canonical,aliases):aliases;
 const variants=numeralVariants(canonical);
 add(canonical,platforms[0],"canonical");
 for(const title of variants)add(title,platforms[0],"numeral");
 if(ordered.length)add(ordered[0],platforms[0],"alias");
 add(canonical,platforms[1],"console-synonym");
 for(const title of ordered.slice(1))add(title,platforms[0],"alias");
 for(const title of [...variants,...ordered])add(title,platforms[1],"alternate-console");
 for(const console of platforms.slice(2))add(canonical,console,"console-synonym");
 return {catalogueId:game.id,platform:game.platform,status:queries.length?"PLANNED":"NO_SAFE_QUERY",queries};
}

// Sellers may omit a subtitle. Only shorten to a known, unambiguous
// multi-word name. Keep the baseline for pagination and the existing
// aliases. When adding the short primary query, pair the numeral variant
// with the alternate console. Never use a query as listing evidence.
function subtitleQueries(game,resolver,queries){
 const split=game.title.indexOf(":");
 if(split<0||!resolver?.resolveTarget)return null;
 const short=words(game.title.slice(0,split)),full=words(game.title);
 if(!usable(short)||!short.includes(" ")||!full.startsWith(short+" "))return null;
 if(!Array.isArray(game.aliases)||!game.aliases.slice(0,100).some(a=>key(a)===key(short)))return null;
 const unique=name=>resolver.resolveTarget({game:name,platform:game.platform})?.id===game.id;
 if(!unique(short)||!unique(full))return null;
 const [primary,alternate]=consoles[game.platform];
 const base=short+" "+primary;
 const hasBase=queries.some(q=>key(q.query)===key(base));
 const variants=numeralVariants(short);
 const plan=[null];
 let alternateCovered=false;
 for(const {query,reason} of queries){
  if(reason==="canonical")continue;
  if(reason==="console-synonym"&&query===full+" "+alternate){
   plan.push(hasBase?short+" "+alternate:base);
  }else if(reason==="numeral"){
   const variant=variants.find(v=>query.startsWith(v+" ")&&unique(v));
   if(variant&&!hasBase){
    plan.push(variant+" "+alternate);
    alternateCovered=true;
   }else plan.push(variant?variant+" "+primary:query);
  }else plan.push(query);
 }
 if(!hasBase&&(!alternateCovered||!plan.includes(base)))return null;
 if(plan.length>4||plan.slice(1).some(q=>[...q].length>100))return null;
 return new Set(plan.map(key)).size===plan.length?plan:null;
}

// Catalogue order can give a scarce slot to the full title plus a year.
// Only reprioritize already-resolved names when the first repeats the title.
// Initials and year removal are comparisons, never new aliases or evidence.
function prioritizeDistinctNames(canonical,aliases){
 const title=key(canonical);
 if(aliases.length<2||!(" "+key(aliases[0])+" ").includes(" "+title+" "))return aliases;
 const keys=new Set(aliases.map(key));
 const undated=new Set([...keys].filter(k=>/^(?:19|20)\d{2} /.test(k)).map(k=>k.slice(5)));
 const initials=name=>name.split(" ").map(t=>/^\d+$/.test(t)?t:t[0]).join("");
 const main=initials(title);
 const sequel=title.match(/ \d+$/)?.[0];
 const preferred=[],other=[];
 for(const alias of aliases){
  const name=key(alias),abbr=initials(name);
  const paired=name.includes(" ")&&/^[a-z]{3,}$/.test(abbr)&&keys.has(abbr);
  const numbered=undated.has(title)&&sequel&&name.endsWith(sequel)&&/^[a-z]{3,} \d+$/.test(name);
  const distinct=!(" "+name+" ").includes(" "+title+" ");
  if(distinct&&(name===main||paired||undated.has(name)||numbered))preferred.push(alias);
  else other.push(alias);
 }
 return [...preferred,...other];
}

// Private expanded search only: prefer both PS1 console spellings when
// this does not displace any existing canonical-platform alias or numeral
// query. Never trade known name coverage for console coverage blindly.
// Keep the exact baseline (null), the four-call cap and provider-safe forms.
export function planPrivateExpandedQueries(game,{identityResolver}={}){
 const standard=planCatalogueDiscovery(game,{identityResolver,maxQueries:4,privateExpansion:true});
 if(!standard.queries.length){
  // Very short canonical titles (D2, X2, Vs.) may have no longer alias.
  // Only search a unique catalogue spelling paired with its console.
  // This does not admit short tokens to the listing identity resolver.
  if(!/^[A-Za-z][A-Za-z0-9]\.?$/.test(game.title))return [];
  const record=identityResolver?.resolveTarget?.({game:game.title,platform:game.platform});
  if(record?.id!==game.id||record.title!==game.title)return [];
  return [null,...consoles[game.platform].slice(1).map(console=>words(game.title)+" "+console)];
 }
 const shortened=subtitleQueries(game,identityResolver,standard.queries);
 if(shortened)return shortened;
 const current=standard.queries.filter(q=>q.reason!=="canonical").map(q=>q.query).slice(0,3);
 if(game.platform!=="PS1")return [null,...current];
 const canonical=words(game.title);
 const psx=canonical+" PSX",playstation=canonical+" PlayStation";
 const safe=q=>[...q].length<=100&&/^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u.test(q);
 const primary=standard.queries.filter(q=>q.reason==="alias"||q.reason==="numeral").map(q=>q.query);
 const seen=new Set([key(game.title+" PS1")]),candidate=[];
 for(const q of [psx,playstation,...primary,...current]){
  if(!safe(q)||seen.has(key(q)))continue;
  seen.add(key(q));candidate.push(q);
  if(candidate.length===3)break;
 }
 if(!primary.every(q=>candidate.some(c=>key(c)===key(q))))return [null,...current];
 // If the balanced candidate does not add a missing console spelling,
 // retain existing order and coverage.
 if(![psx,playstation].some(q=>candidate.includes(q)&&!current.includes(q)))return [null,...current];
 return [null,...candidate];
}
