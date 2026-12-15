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
export function planCatalogueDiscovery(game,{identityResolver,maxQueries=4,maxLength=100}={}){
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
 const variants=numeralVariants(canonical);
 add(canonical,platforms[0],"canonical");
 for(const title of variants)add(title,platforms[0],"numeral");
 if(aliases.length)add(aliases[0],platforms[0],"alias");
 add(canonical,platforms[1],"console-synonym");
 for(const title of aliases.slice(1))add(title,platforms[0],"alias");
 for(const title of [...variants,...aliases])add(title,platforms[1],"alternate-console");
 for(const console of platforms.slice(2))add(canonical,console,"console-synonym");
 return {catalogueId:game.id,platform:game.platform,status:queries.length?"PLANNED":"NO_SAFE_QUERY",queries};
}

// Private expanded search only: prefer both PS1 console spellings when
// this does not displace any existing canonical-platform alias or numeral
// query. Never trade known name coverage for console coverage blindly.
// Keep the exact baseline (null), the four-call cap and provider-safe forms.
export function planPrivateExpandedQueries(game,{identityResolver}={}){
 const options={identityResolver,maxQueries:4};
 const standard=planCatalogueDiscovery(game,options);
 if(!standard.queries.length){
  // Very short canonical titles (D2, X2, Vs.) may have no longer alias.
  // Only search a unique catalogue spelling paired with its console.
  // This does not admit short tokens to the listing identity resolver.
  if(!/^[A-Za-z][A-Za-z0-9]\.?$/.test(game.title))return [];
  const record=identityResolver?.resolveTarget?.({game:game.title,platform:game.platform});
  if(record?.id!==game.id||record.title!==game.title)return [];
  return [null,...consoles[game.platform].slice(1).map(console=>words(game.title)+" "+console)];
 }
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
