// Private interactive evidence model. Fixed, bounded claims with provenance.
// No photo retrieval, provider retention, inferred language from disc IDs,
// or training data. Unknown is distinct from contradictory evidence.
const state=claims=>claims.some(x=>x.polarity==="positive")?(claims.some(x=>x.polarity==="negative")?"CONFLICTING":"SUPPORTED"):claims.some(x=>x.polarity==="negative")?"CONTRADICTED":"UNKNOWN";
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const grammarText=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/&|\+/g," and ").replace(/[^\p{L}\p{N},/]+/gu," ").replace(/([,/])/g," $1 ").replace(/\s+/g," ").trim();
const foreign="french|german|spanish|italian|dutch|portuguese|japanese|polish|russian|chinese|korean|danish|swedish|norwegian|finnish|greek|czech|hungarian";
const scopes={packaging:"(?:cover|packaging|box|case artwork|rear cover|back cover)",manual:"(?:manual|booklet|instructions)",gameLanguage:"(?:game|gameplay|in game|audio|subtitles|game text|voice acting)"};
const languages="(?:"+ "english|"+foreign+")";
const list=languages+"(?:\\s+(?:and|or|/|,(?:\\s+and)?)\\s+"+languages+")*";
const anyScope="(?:"+Object.values(scopes).join("|")+")";
const filler="(?:(?:is|are|printed|written|language|languages)\\s+)*";
const scopeSuffix=new RegExp("\\b"+anyScope+"\\s+"+filler+"(?:in\\s+)?$");
const nextScope=new RegExp("^\\s+"+anyScope+"\\b");
const negativePrefix=/\b(?:not|no|without|non|neither|rather than)\s+(?:(?:an?|the|original|in)\s+){0,3}$/;
const uncertainty=/\b(?:if|may|might|could|possibly|probably|unsure|not sure|unknown|stock photo|example photo|replacement|reproduction|replica|not included|not supplied|not original|not guaranteed|cannot confirm|cant confirm)\b/;
function add(claims,source,code,polarity){
 if(!claims.some(x=>x.source===source&&x.code===code&&x.polarity===polarity))claims.push({source,code,polarity});
}
function languageList(value){
 if(!new RegExp("^"+list+"$").test(value)||/\bor\b|\//.test(value))return null;
 const terms=[...new Set(value.match(new RegExp("\\b"+languages+"\\b","g"))||[])];
 return terms.length?terms:null;
}
function addLanguage(claims,source,value,negated=false){
 const terms=languageList(value);
 if(!terms)return;
 if(negated){
  if(terms.length===1&&terms[0]==="english")add(claims,source,"EXPLICIT_NOT_ENGLISH","negative");
  return;
 }
 add(claims,source,terms.length>1?"EXPLICIT_MULTILINGUAL":"EXPLICIT_LANGUAGE",terms.includes("english")?"positive":"negative");
}
function claimsFrom(text,source,out){
 // Bounded, sentence-local grammar. Coordinate languages within a single
 // material scope; don't treat "English cover and German manual" as one list.
 for(const part of String(text||"").slice(0,6000).split(/[.!?;\n]+/).slice(0,100)){
  const n=norm(part),g=grammarText(part);
  if(!n)continue;
  const uncertain=uncertainty.test(n);
  const alternatives=/\bor\b/.test(g)&&(g.match(new RegExp("\\b"+languages+"\\b","g"))||[]).length>1;
  if(!uncertain&&!alternatives)for(const [key,scope] of Object.entries(scopes)){
   const before=new RegExp("\\b("+list+")\\s+"+scope+"\\b","g");
   const after=new RegExp("\\b"+scope+"\\s+"+filler+"(?:(not)\\s+)?(?:in\\s+)?("+list+")\\b","g");
   for(const m of g.matchAll(before)){
    const prefix=g.slice(0,m.index);
    // "cover in English and German manual" has ambiguous coordination.
    // Do not bind its whole language list to the second scope.
    if(scopeSuffix.test(prefix))continue;
    // A partial list beginning after an ambiguous slash is not evidence.
    if(/(?:\/|\bor\b)\s*$/.test(prefix))continue;
    addLanguage(out[key],source,m[1],negativePrefix.test(prefix));
   }
   for(const m of g.matchAll(after)){
    const prefix=g.slice(0,m.index),suffix=g.slice(m.index+m[0].length);
    if((m[2].match(new RegExp("\\b"+languages+"\\b","g"))||[]).length>1&&nextScope.test(suffix))continue;
    // If a list is followed by a slash we cannot claim an unambiguous language.
    if(/^\s*\/\s*/.test(suffix))continue;
    addLanguage(out[key],source,m[2],!!m[1]||negativePrefix.test(prefix));
   }
  }
  if(!uncertain&&/\b(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n)&&!/\b(?:not|no|non|unlike|rather than)\s+(?:(?:an?|the)\s+)?(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n))
   add(out.releaseClaim,source,"SELLER_UK_RELEASE","positive");
 }
}
// Remove a literal leading canonical game name only when the catalogue
// independently resolved it uniquely. Its words are not seller claims.
// Do not strip a guessed alias, other title occurrence or description text.
function scopedSellerTitle(row){
 const identity=row.classification?.catalogueIdentity;
 if(identity?.status!=="UNIQUE"||typeof identity.title!=="string"||!identity.title)return row.title;
 const title=String(row.title||"").normalize("NFC");
 const canonical=identity.title.normalize("NFC");
 if(title.slice(0,canonical.length).toLowerCase()!==canonical.toLowerCase())return row.title;
 const rest=title.slice(canonical.length);
 if(rest&&/^[\p{L}\p{M}\p{N}]/u.test(rest))return row.title;
 return rest;
}
export function collectPrivateCopyEvidence(row){
 const out={packaging:[],manual:[],gameLanguage:[],releaseClaim:[]};
 for(const [source,text] of [["TITLE",scopedSellerTitle(row)],["SUMMARY",row.description],["DETAIL",row.sellerDescriptionEvidence]])claimsFrom(text,source,out);
 for(const [field,key] of [["packaging language","packaging"],["manual language","manual"],["game language","gameLanguage"]]){
  const values=Array.isArray(row.languageSpecifics?.[field])?row.languageSpecifics[field]:[];
  for(const value of values.slice(0,10))addLanguage(out[key],"ITEM_SPECIFIC",grammarText(value));
 }
 const attributes=Object.fromEntries(Object.entries(out).map(([key,claims])=>[key,{state:state(claims),claims}]));
 // UK wording is indirect seller evidence, not confirmed printed language.
 const packageState=attributes.packaging.state,manualState=attributes.manual.state;
 const direct=packageState==="SUPPORTED",uk=attributes.releaseClaim.state==="SUPPORTED";
 let englishMaterials="UNKNOWN";
 if(packageState==="CONFLICTING"||manualState==="CONFLICTING"||((direct||uk)&&(packageState==="CONTRADICTED"||manualState==="CONTRADICTED")))englishMaterials="CONFLICTING";
 else if(packageState==="CONTRADICTED"||manualState==="CONTRADICTED")englishMaterials="CONTRADICTED";
 else if(direct||uk)englishMaterials="SUPPORTED";
 return {attributes,englishMaterials,languageBasis:englishMaterials==="SUPPORTED"?(direct?"PACKAGING_CLAIM":"UK_RELEASE_CLAIM"):"NONE"};
}
// Only affirmative contiguous lists of three different physical components
// qualify. These are seller descriptions, not confirmation of original extras
// or the required number of game discs.
const component="(?:(?:the|original|game|instruction)\\s+)*(?:disc|disk|discs|disks|case|box|manual|booklet|instructions)";
const separator="\\s+(?:and|,(?:\\s+and)?)\\s+";
const componentList=new RegExp("\\b("+component+")"+separator+"("+component+")"+separator+"("+component+")\\b","g");
const componentKind=s=>/\b(?:disc|disk|discs|disks)$/.test(s)?"disc":/\b(?:case|box)$/.test(s)?"case":"manual";
const negativeContents=/\b(?:not|no|missing|without|only|incomplete|unboxed|partial|separate|separately|individually|replacement|repro|replica|unsealed|resealed)\b/;
function positiveContents(row){
 let full=false,three=false,caseManual=false;
 for(const text of [scopedSellerTitle(row),row.description,row.sellerDescriptionEvidence]){
  for(const part of String(text||"").slice(0,6000).split(/[.!?;\n]+/).slice(0,100)){
   const n=norm(part),g=grammarText(part);
   if(uncertainty.test(n)||negativeContents.test(n)||/\b(?:or|complete your collection|complete the collection|complete a collection)\b/.test(n))continue;
   if(/\b(?:cib|complete|sealed)\b/.test(n))full=true;
   if(/\b(?:boxed(?: copy)?|box|case)\s+(?:(?:with|and)\s+)?(?:the\s+)?(?:instruction\s+)?(?:manuals?|booklet|instructions)\b/.test(n))caseManual=true;
   for(const m of g.matchAll(componentList))if(new Set(m.slice(1,4).map(componentKind)).size===3)three=true;
  }
 }
 return {full,three,caseManual};
}
export function refinePrivateCompleteness(row,c){
 if(c.missingGameDisc===true||c.itemType&&c.itemType!=="GAME")return c.completeness;
 // Keep all legacy explicit negative / partial states intact.
 if(c.completeness!=="complete"&&c.completeness!=="unknown")return c.completeness;
 const {full,three,caseManual}=positiveContents(row);
 if(c.completeness==="complete")return full||three||caseManual?"complete":"unknown";
 return three?"complete":"unknown";
}
// Private preview only: recognize explicit edition claims that the legacy
// classifier misses. Do not infer Original from absence of a budget label.
export function refinePrivateEdition(row,c){
 if(c.edition!=="Original / not flagged"||c.itemType!=="GAME"||c.isBundle||c.isPromo||c.conflicts?.length)return c.edition;
 const identity=c.catalogueIdentity;
 if(identity?.status!=="UNIQUE"||typeof identity.title!=="string")return c.edition;
 const title=norm(row.title),name=norm(identity.title);
 if(!name)return c.edition;
 const padded=" "+title+" ",needle=" "+name+" ",at=padded.indexOf(needle);
 if(at<0||padded.indexOf(needle,at+needle.length-1)>=0)return c.edition;
 // Only evidence after the literal canonical title; never a word in a title.
 const suffix=padded.slice(at+needle.length).trim();
 if(!suffix||uncertainty.test(title)||/\b(?:not|no|non|without|rather than|or|bootleg|fake|replica|repro|reproduction|counterfeit|replacement|custom|bundle|collection|job lot|demo|promo|promotional|resale|limited|collectors|collector|special|directors cut|director s cut)\b/.test(title))return c.edition;
 const original=/\b(?:original (?:(?:uk|pal|european|europe) ){0,2}(?:release|edition|version)|first (?:print|pressing))\b/.test(suffix);
 const reissue=/\b(?:reissue(?:d)?|re release(?:d)?|rerelease(?:d)?)\b/.test(suffix);
 if(original===reissue||/\b(?:reissue(?:d)?|re release(?:d)?|rerelease(?:d)?) (?:case|box|manual|cover|artwork|disc|disk)\b/.test(suffix))return c.edition;
 return original?"Original":"Budget / reissue";
}
export function applyPrivateCopyEvidence(row){
 const copyEvidence=collectPrivateCopyEvidence(row),c={...row.classification};
 c.englishFriendly=copyEvidence.englishMaterials==="SUPPORTED"?true:copyEvidence.englishMaterials==="CONTRADICTED"?false:null;
 const prior=c.completeness;
 c.completeness=refinePrivateCompleteness(row,c);
 c.edition=refinePrivateEdition(row,c);
 if(c.completeness==="unknown")c.completenessConfidence="None";
 else if(prior==="unknown"&&c.completeness==="complete")c.completenessConfidence="Medium";
 return {...row,classification:c,copyEvidence};
}
