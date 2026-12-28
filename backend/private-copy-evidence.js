import {normalizeSeriesNumbers,privateAliasRemainder} from "./catalogue-identity.js";
import {hasPrivateGameSet} from "./private-game-sets.js";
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
 for(const part of String(text||"").slice(0,6000).split(/[.!;\n]+/).slice(0,100)){
  // A question is not affirmative evidence. Keep any independent answer.
  const answer=part.slice(part.lastIndexOf("?")+1);
  const n=norm(answer),g=grammarText(answer);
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
  if(!uncertain&&!/\buk (?:based|seller|postage|post|shipping|delivery|dispatch|stock|only)\b/.test(n)&&/\b(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n)&&!/\b(?:not|no|non|unlike|rather than)\s+(?:(?:an?|the)\s+)?(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n))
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
const media="(?:all (?:(?:[1-9]|two|three|four|five|six) )?)?(?:game )?dis[ck]s?";
const packaging="(?:box|case|both cases)";
const instructions="(?:manuals?|booklets?|instructions|instruction (?:book|booklet|manual))";
const component="(?:the )?(?:original )?(?:"+media+"|game|"+packaging+"|"+instructions+")";
const separator="\\s+(?:and|,(?:\\s+and)?)\\s+";
const componentList=new RegExp("\\b("+component+")"+separator+"("+component+")"+separator+"("+component+")\\b","g");
const inCase=new RegExp("\\b"+media+" and (?:the )?"+instructions+" in (?:the |its )?(?:original )?"+packaging+"$");
const boxedSet=new RegExp("\\ball (?:game )?dis[ck]s(?: and | , )"+instructions+" with (?:the )?(?:original )?"+packaging+"$");
const componentKind=s=>/\b(?:game|dis[ck]s?)$/.test(s)?"disc":/\b(?:cases?|box)$/.test(s)?"case":"manual";
const negativeContents=/\b(?:not|no|missing|without|only|incomplete|unboxed|partial|separate|separately|individually|replacement|repro|replica|unsealed|resealed|minus|except|excluding|wanted|photocopied)\b/;
function affirmativeInventory(g){
 if(/\b(?:bonus|demo|spare|soundtrack|sample|extra|guide|holder|pictures?|photos?|example|wanted|looking for|need|seeking|download|digital|display|advert|artwork|reproduction|damaged|requires?|ideal for|fits?|compatible with)\b/.test(g))return false;
 if(inCase.test(g)||boxedSet.test(g))return true;
 for(const m of g.matchAll(componentList)){
  const suffix=g.slice(m.index+m[0].length).trim();
  if(suffix&&!/^(?:pal|uk|ps1|ps2|dreamcast|included|present|included in sale)$/.test(suffix))continue;
  if(new Set(m.slice(1,4).map(componentKind)).size===3)return true;
 }
 return false;
}
function positiveContents(row){
 let full=false,three=false,boxedManual=false;
 for(const text of [scopedSellerTitle(row),row.description,row.sellerDescriptionEvidence]){
  for(const part of String(text||"").slice(0,6000).split(/[.!;\n]+/).slice(0,100)){
   const answer=part.slice(part.lastIndexOf("?")+1);
   const n=norm(answer.replace(/(?:\bw\s*\/|\/\s*w)\s*(?=(?:the\s+)?(?:instruction\s+)?(?:manuals?|booklet|instructions)\b)/gi,"with ")),g=grammarText(answer);
   const contents=n.replace(/\bno (?:tears?|scratches|cracks|damage|discs (?:are )?missing)\b/g," ");
   if(uncertainty.test(n)||negativeContents.test(contents)||/\b(?:or|complete your collection|complete the collection|complete a collection)\b/.test(n))continue;
   // Require the entire statement to describe the offered components.
   // A manual alone, a bonus disc or wording about spare parts won't do.
   if(/^(?:contents |includes )?(?:the )?(?:game )?dis[ck]s? (?:in|with) (?:the |its )?(?:original )?(?:case|box) (?:and|with) (?:the |its )?(?:original )?(?:instruction )?(?:manual|booklet|instructions)$/.test(n))three=true;
   if(/\b(?:cib|sealed|complete(?! (?:your|the|a) (?:set|collection)\b| (?:set of|manual|walkthrough|guide|instructions|case|box|disc|discs)\b))\b/.test(n))full=true;
   if(/\bboxed(?: copy)?\s+(?:(?:with|and)\s+)?(?:the\s+)?(?:instruction\s+)?(?:manuals?|booklet|instructions)\b/.test(n))boxedManual=true;
   if(affirmativeInventory(g))three=true;
  }
 }
 return {full,three,boxedManual};
}
export function refinePrivateCompleteness(row,c){
 if(c.missingGameDisc===true||c.itemType&&c.itemType!=="GAME")return c.completeness;
 // Keep all legacy explicit negative / partial states intact.
 if(c.completeness!=="complete"&&c.completeness!=="unknown")return c.completeness;
 const {full,three,boxedManual}=positiveContents(row);
 if(three||boxedManual)return "complete";
 return c.completeness==="complete"&&full?"complete":"unknown";
}
// Scope "only" to the offered components. A count, condition note or
// postage restriction alone says nothing about the rest of the set.
function checkPartsOffer(row,c){
 if(c.itemType!=="GAME"||c.catalogueIdentity?.status!=="UNIQUE"||c.missingGameDisc)return;
 const title=scopedSellerTitle(row),g=grammarText(title);
 const subset=/\b(?:cd|dis[ck]s?) ?[1-9](?: and [1-9])? only(?: and (?:the )?(?:manuals?|booklets?))?\b/;
 const passport=/\bpassport dis[ck](?: and (?:manuals?|booklets?))? only\b/;
 const offer=g.match(subset)||(c.platform==="Dreamcast"&&c.catalogueIdentity.title==="Shenmue"&&g.match(passport));
 if(!offer)return;
 const suffix=g.slice(offer.index+offer[0].length).trim();
 const claims=norm([title,row.description,row.sellerDescriptionEvidence].join(" "));
 if(!/^(?:fast post(?:age)?|[12][0-9]{3})?$/.test(suffix)||/[?]|[+&]\s*$/.test(title)||
    uncertainty.test(claims)||/\b(?:not|no|never|except|all discs|all disks|complete|cib|boxed|sealed|case|box|bonus|soundtrack|demo|photo|picture|tested|scratches|marks|damage|read|plays?|missing|wanted|extra|spare)\b/.test(claims)||
    row.partialSummary||c.completeness==="complete"){
  c.conflicts=[...new Set([...c.conflicts,"Check which components are included."])];
 }else c.completeness="incomplete";
}
// Check individual sources before accepting CIB shorthand. A missing bonus
// disc or a qualified statement is not proof a required game disc is absent.
function contentsWarnings(row,c){
 if(c.itemType!=="GAME"||c.missingGameDisc)return;
 for(const text of [scopedSellerTitle(row),row.description,row.sellerDescriptionEvidence]){
  for(const part of String(text||"").slice(0,6000).split(/[.!;\n]+/)){
   const n=norm(part.replace(/\bw\s*\/\s*o\b/gi,"without"));
   // A labelled negative applies only to that component. "Manual: no
   // damage" and "Disc: no scratches" are condition statements.
   const absent=part.trim().match(/^(manual|disc|disk|case|box)\s*:\s*(?:no|none)$/i)?.[1].toLowerCase();
   const manualException=/\b(?:minus|except|excluding) (?:the )?(?:instruction )?(?:manual|booklet|instructions)\b/.test(n);
   const manual=absent==="manual"||manualException||/\b(?:(?:no|without|missing) (?:the )?(?:instruction )?(?:manual|booklet|instructions)|(?:manual|booklet|instructions) (?:(?:is|are|was|were|has been|have been) )?(?:missing|absent|lost|not included|not supplied))\b/.test(n);
   const disc=absent==="disc"||absent==="disk"||/\b(?:(?:disc|disk)(?: ?\d+)? (?:(?:is|was|has been) )?(?:missing|absent|lost|not included|not supplied)|missing (?:the )?(?:first |second |third |fourth |game )?(?:disc|disk)(?: ?\d+)?)\b/.test(n);
   const missingCase=absent==="case"||absent==="box"||/\b(?:(?:no|without|missing) (?:the )?(?:case|box)(?! (?:damage|cracks?|scratches|wear|defects?|issues?|art|artwork|inserts?|sleeve|manual|lid|hinges?|only))|(?:case|box) (?:(?:is|was|has been) )?(?:missing|absent|lost|not included|not supplied)(?! (?:a|an|the|its|one|both|hinges?|tabs?|clips?|artwork|inserts?)\b))\b/.test(n);
   const partial=/\b(?:disc|disk) ?\d+ only\b/.test(n);
   // A short count may describe a particular disc, not a confirmed loss.
   // Hold the copy for review rather than excluding it on a count alone.
   const count=n.match(/\b([1-9]) of ([1-9]) dis[ck]s\b/);
   if((count&&Number(count[1])<Number(count[2]))||
      /\b(?:only \d+ dis[ck]s|(?:game )?dis[ck]s(?: [1-9](?: and [1-9])?)? only|dis[ck] [1-9] of [1-9] only|missing (?:the )?(?:bonus|passport) dis[ck])\b/.test(n)||
      /\b(?:replacement|replica|reproduction|repro|copied|photocopied) (?:instruction )?(?:manual|instructions|booklet|case|box|dis[ck])\b/.test(n)||
      /\b(?:manual|booklet|instructions|case|box|dis[ck](?: [1-9])?) (?:is |are )?(?:not present|sold separately|a reproduction|a copy|a replacement)\b/.test(n))
    c.conflicts=[...new Set([...c.conflicts,"Check which components are included."])];
   if(!missingCase&&!manual&&!disc&&!partial&&!/\b(?:manual|booklet|disc|disk) (?:may|might|could) be missing\b/.test(n))continue;
   if((manualException&&!/\b(?:manual|booklet|instructions)$/.test(n))||uncertainty.test(n.replace(/\bnot (?:included|supplied)\b/g,""))||part.includes("?")||/\b(?:demo|bonus|soundtrack|extras?|passport|nothing missing|not missing|found|replaced|recovered)\b/.test(n)){
    c.conflicts=[...new Set([...c.conflicts,"Check which components are included."])];
   }else if(disc||partial||missingCase){
    c.completeness="incomplete";
    if(disc)c.missingGameDisc=true;
   }else if(manual&&["complete","unknown"].includes(c.completeness)){
    c.completeness="no_manual";
   }
  }
 }
}
// Only explicit edition claims. "Standard Edition" and a year alone do not
// distinguish the first release from a later reprint. Never combine fields
// to form an edition phrase. Free text must describe this copy directly.
const editionPatterns=[
 ["Original",/\b(?:original (?:(?:uk|pal|european|europe) ){0,2}(?:release|edition|version)|(?:first|1st) (?:print|printing|pressing|edition|release|press))\b/],
 ["Original / black label",/\bblack ?label\b/],
 ["Platinum",/\bplatinum\b/],
 ["Budget / reissue",/\b(?:reissue(?:d)?|re issue(?:d)?|re release(?:d)?|rerelease(?:d)?|reprint|greatest hits|essentials|value series|white label)\b/]
];
const editionFamily=value=>value.startsWith("Original")?"original":"reissue";
const componentSuffix=/^\s+(?:(?:replacement|outer|front|rear|back|instruction|game) )?(?:case|box|manual|cover|artwork|disc|disk|insert|booklet)\b/;
// Use only catalogue-confirmed ordinal equivalents of a numbered title.
// Do not treat arbitrary aliases as seller evidence or rewrite the claim.
function editionTitleSpan(rawTitle,identity){
 const title=norm(rawTitle),name=norm(identity.title);
 if(!name)return null;
 const canonical=normalizeSeriesNumbers(name);
 const numbered=/ [0-9]+$/.test(canonical)&&identity.matchedName===canonical;
 const padded=" "+(numbered?normalizeSeriesNumbers(title):title)+" ";
 const needle=" "+(numbered?canonical:name)+" ";
 const at=padded.indexOf(needle);
 if(at<0||padded.indexOf(needle,at+needle.length-1)>=0)return null;
 const before=padded.slice(0,at).trim();
 const skip=(before?before.split(" ").length:0)+name.split(" ").length;
 return {title,before,suffix:title.split(" ").slice(skip).join(" ")};
}
// Short seller titles may identify the game by an alias alone. Require a
// literal leading catalogue name, independently unique on the selected
// platform, and the console immediately after it. Never invent initials.
function aliasEditionSpan(row,target,resolver){
 if(!target||!resolver)return null;
 const rest=privateAliasRemainder(row,target,resolver);
 if(!rest)return null;
 const consoleAfter={
  PS1:/^\s+(?:ps1|psx|playstation(?!\s*[2-5])(?:\s+1)?)\b/i,
  PS2:/^\s+(?:ps2|playstation\s+2)\b/i,
  Dreamcast:/^\s+(?:sega\s+)?dreamcast\b/i
 };
 if(!consoleAfter[target.platform]?.test(rest))return null;
 const title=norm(row.title);
 const alias=norm(String(row.title).normalize("NFC").slice(0,-rest.length));
 if(!alias||editionPatterns.some(([,pattern])=>pattern.test(alias))||
    (" "+norm(rest)+" ").includes(" "+alias+" "))return null;
 return {title,before:"",suffix:norm(rest)};
}
function editionEvidence(row,c,target,resolver){
 const identity=c.catalogueIdentity;
 if(c.itemType!=="GAME"||c.isBundle||c.isPromo||c.conflicts?.length||identity?.status!=="UNIQUE")return null;
 const span=editionTitleSpan(row.title,identity)??aliasEditionSpan(row,target,resolver);
 if(!span)return null;
 const {title,before,suffix}=span;
 const claims=[];
 let disputed=false;
 function inspect(raw,source){
  const n=norm(raw).replace(/\bfrom my (?:personal )?collection\b/g,"").replace(/\bwith (?:a )?bonus demo(?: disc)?\b/g,"").trim();
  // A full release label in a structured field or standalone seller
  // statement. Never strip a component suffix or qualify "Standard".
  if(source!=="TITLE"&&!raw.includes("?")&&/^(?:this (?:copy|game) is |this is |edition )?(?:the |a )?(?:budget (?:edition|release)|(?:reissue|re issue|re release|rerelease|greatest hits|essentials|white label) edition)$/.test(n)){
   claims.push({value:"Budget / reissue",source});
   return;
  }
  if(/\bbudget (?:edition|release)\b/.test(n))disputed=true;
  for(const [value,pattern] of editionPatterns){
   const hit=n.match(pattern);
   if(!hit)continue;
   const prefix=n.slice(0,hit.index).trim(),suffix=n.slice(hit.index+hit[0].length);
   // Structured "Platinum Edition" and "Black Label Edition" qualify.
   // A phrase about a release date, press kit or component does not.
   const rest=/^(?:Platinum|Original \/ black label)$/.test(value)?suffix.replace(/^ (?:edition|version)\b/,""):suffix;
   const direct=source==="TITLE"||(!rest&&(!prefix||/^(?:this (?:copy|game) is|this is|it is|edition)(?: (?:the|an?))?$/.test(prefix)));
   if(!direct||componentSuffix.test(rest)||/^ (?:date|year|kit|pack|material|advert|poster|art|sleeve|inlay|guide|soundtrack|extras?|bonus|sticker|leaflet|flyer|obi|map|in [0-9]{4})\b/.test(rest)||uncertainty.test(n)||raw.includes("?")||
      /\b(?:not|no|non|without|rather than|or|bootleg|fake|replica|repro|reproduction|counterfeit|replacement|custom|bundle|collection|job lot|demo|promo|promotional|resale|limited|collectors|collector|special|directors cut|director s cut)\b/.test(n)){
    disputed=true;
    continue;
   }
   claims.push({value,source});
  }
 }
 // Avoid treating edition words in a catalogue title as seller evidence.
 if(!uncertainty.test(title)&&!/\b(?:not|no|non|without|possibly|fake|bootleg|repro)\b/.test(before)){
  inspect(suffix+(String(row.title).includes("?")?"?":""),"TITLE");
 }else disputed=true;
 for(const [source,text] of [["SUMMARY",row.description],["DETAIL",row.sellerDescriptionEvidence]]){
  for(const part of String(text||"").slice(0,6000).split(/[.!;\n]+/))inspect(part,source);
 }
 const editions=row.itemSpecifics?.edition;
 if(Array.isArray(editions))for(const value of editions)inspect(value,"ITEM_SPECIFIC");
 const families=new Set(claims.map(x=>editionFamily(x.value)));
 const known=editionPatterns.some(([value])=>value===c.edition);
 if(known)families.add(editionFamily(c.edition));
 if(families.size>1||disputed&&(known||claims.length))return {conflict:true};
 if(disputed||!claims.length||(!known&&c.edition!=="Original / not flagged"))return null;
 // Prefer the source naming the specific recognised edition.
 return claims.find(x=>x.value===c.edition)||claims[0];
}
export function refinePrivateEdition(row,c){
 if(c.edition!=="Original / not flagged")return c.edition;
 return editionEvidence(row,c)?.value||c.edition;
}
export function applyPrivateCopyEvidence(row,target,identityResolver){
 const copyEvidence=collectPrivateCopyEvidence(row),c={...row.classification};
 c.englishFriendly=copyEvidence.englishMaterials==="SUPPORTED"?true:copyEvidence.englishMaterials==="CONTRADICTED"?false:null;
 if(!c.isBundle&&target&&hasPrivateGameSet(row,target,identityResolver))c.isBundle=true;
 if(row.partialSummary)c.conflicts=[...new Set([...c.conflicts,"Marketplace summary is truncated. Check the listing details."])];
 if(target?.completeness==="cib"&&[row.title,row.description,row.sellerDescriptionEvidence].some(t=>/\b(?:game|disc|disk|case|box|manual) only\b/i.test(t||"")))
  c.conflicts=[...new Set([...c.conflicts,"Check which components are included."])];
 const prior=c.completeness;
 if(target?.completeness==="cib")checkPartsOffer(row,c);
 contentsWarnings(row,c);
 c.completeness=refinePrivateCompleteness(row,c);
 const evidence=editionEvidence(row,c,target,identityResolver);
 if(evidence?.conflict){
  c.edition="Unknown";
  c.conflicts=[...new Set([...c.conflicts,"Edition claims are conflicting or unclear."])];
 }else if(evidence){
  c.edition=evidence.value;
  copyEvidence.editionSource=evidence.source;
 }
 if(c.completeness==="unknown")c.completenessConfidence="None";
 else if(prior==="unknown"&&c.completeness==="complete")c.completenessConfidence="Medium";
 return {...row,classification:c,copyEvidence};
}
